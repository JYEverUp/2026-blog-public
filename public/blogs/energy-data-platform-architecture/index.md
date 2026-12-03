*一个能源数据中台的架构复盘，从零发版指标规则到分片、异步复算和两级缓存。*

假设今天补录了一笔上个月的耗煤量。对录入的人来说，改的是一个数字。对系统来说，上个月的煤耗可能要重算，这个月的环比也可能跟着变。与此同时，集团经营会上有人正在查全年的成本和利润。录入、复算、查报表，都在碰同一套数据。

我讲这个项目时，就从这笔补录开始。因为它能把三件事讲清楚：**谁决定哪些指标要重算，数据怎么写进去，看板什么时候能看到新结果。** 把这三件事顺着走一遍，SpEL、ShardingSphere、RocketMQ 和 Canal 各自解决的问题也就清楚了。

## 一笔数据从哪里来，又去了哪里

数据主要来自厂站 SIS（生产实时数据系统）、人工填报和 Excel 导入。Java 指标模块基于 JeeSite 和 MyBatis，把数据统一成**指标编码、统计日期、指标值**。指标定义里还会维护组织、机组、单位、统计周期和记录粒度。比如年累计利润可以每月存一条，年度预算可以一年存一条。统一这些口径以后，系统才能判断什么叫“本期”，以及该去哪个周期找对比数据。

![能源数据中台的数据写入、指标复算和看板查询总览](/blogs/energy-data-platform-architecture/assets/architecture.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/architecture.mmd)

## 1. 零发版规则引擎，改一个数就找到该重算的结果

指标的公式存在配置里，由 SpEL 解释执行。保存公式时，系统会提取引用的指标，建立依赖关系，并检查循环依赖。到了数据变更这一步，就可以沿依赖找到受影响的指标。复算要同时考虑**依赖了哪个指标**和**依赖了它的哪个统计周期**。补上的那一天属于 5 月，变动就可能顺着月度指标传到 6 月环比。

![脱敏后的指标详情管理页面，可查看指标名称、单位、机组和周期](/blogs/energy-data-platform-architecture/assets/indicator-detail-redacted.png)

*指标详情管理页面（脱敏处理），时间周期和记录周期在界面上分开配置。*

![脱敏后的指标数据表管理页面，保留日期、数值、单位、同比和环比等列名](/blogs/energy-data-platform-architecture/assets/indicator-data-redacted.png)

*指标数据表管理页面（脱敏处理），一行对应某个统计日期的指标记录。*

![脱敏后的利润指标依赖树，展示利润总额与营业收入、成本和各项费用之间的依赖关系](/blogs/energy-data-platform-architecture/assets/profit-dependency-redacted.png)

*利润指标依赖树（脱敏处理）。从左边的利润指标往右展开，可以看到它直接或间接引用的收入、成本和费用指标。*

![补录耗煤量后受影响的煤耗及同环比指标](/blogs/energy-data-platform-architecture/assets/indicator-dependencies.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/indicator-dependencies.mmd)

下面几种函数，几乎每个经营场景都能碰到。

| 能力 | 用在哪儿 |
| --- | --- |
| `val(-1)`、`yoyVal()` | 取上期值、去年同期值 |
| `qoq()`、`yoy()` | 看环比和同比变化 |
| `sumPeriod()` | 按月汇总日发电量 |
| `avgPeriod(weightId)` | 用每日供电量加权计算月度供电煤耗 |
| `diffPeriod()` | 用累计表底的期末值减期初值，算当期用量 |

扩展函数时，可以用策略模式把同比、汇总、加权等算法各自封装，再用工厂按名称找到实现。业务人员用现有函数拼出新规则，保存配置即可生效。新增一种底层函数才需要开发发版。公式交给更多用户配置时，可以用白名单限制可调用的函数和属性，把完整的 SpEL 执行能力留在受控入口。至于规则生效当天要不要回刷去年的报表，得先由业务确定生效日期和历史重算范围。 [Spring SpEL 求值上下文](https://docs.spring.io/spring-framework/reference/core/expressions/evaluation.html)

## 2. 两级分片，先缩小查哪些表，再优化表里怎么查

历史数据一多，年度趋势和同环比查询很容易把大表打热。库分片键要结合常见查询范围和各组织的数据分布选，厂站维度是一个可能的选择。表层用 ShardingSphere 的自定义 `StandardShardingAlgorithm` 做日期路由。查 5 月就去 5 月表，跨 12 月和次年 1 月就访问两张月份表。范围路由要处理跨年边界，最后由 SQL 的实际日期范围筛掉各月份表里其他年份的数据。 [ShardingSphere 分片算法](https://shardingsphere.apache.org/document/current/en/user-manual/common-config/builtin-algorithm/sharding/)

![按库分片和日期区间路由查询](/blogs/energy-data-platform-architecture/assets/shard-routing.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/shard-routing.mmd)

年度查询时，如果应用已经知道目标分片，SQL 又无法带出库分片条件，可以在对应的 Hint 分片策略下用 `HintManager` 注入分片值。拿只涉及一个库分片的年度查询举例，**候选表范围可以从 8 × 12 张收敛到 1 × 12 张**。再往下看，能否走复合索引、扫描多少行，是数据库执行计划的事。固定 12 张月份表也意味着每年的 5 月数据都会继续进 5 月表。单表行数是容量管理目标，需要随数据增长持续观察。 [ShardingSphere Hint 路由](https://shardingsphere.apache.org/document/5.5.3/en/user-manual/shardingsphere-jdbc/special-api/sharding/hint/)

## 3. 看板读从库，补数写主库，慢在不同地方就分别优化

指标录入和复算结果写主库，经营看板和趋势图在回源时通常读从库。刚保存就要核对基础数据，查询应绕过缓存并读主库，避免遇到复制延迟。利润、成本类查询曾超过 **200 ms**。这类查询常按指标编码定位，再按日期范围取数。可以以 `(index_code, date)` 为例讲复合索引，再用 `EXPLAIN` 检查索引选择和预计扫描行数。 [ShardingSphere 主库路由](https://shardingsphere.apache.org/document/5.5.3/en/user-manual/shardingsphere-jdbc/special-api/readwrite-splitting/hint/) · [MySQL 复合索引](https://dev.mysql.com/doc/refman/8.0/en/multiple-column-indexes.html)

![批量导入事务与看板查询的主从库路由](/blogs/energy-data-platform-architecture/assets/batch-write.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/batch-write.mmd)

批量写入优化的是**每批要与数据库交互几次、提交几次**。在事务里用预编译的参数化 SQL 批量插入，能减少往返和提交开销。批次太大，锁持有时间和失败重试成本也会增加。仓库里的保存逻辑对新增记录使用批量插入，对已有记录逐条更新，项目材料里的倍数对应批量插入。 [MySQL InnoDB 批量装载](https://dev.mysql.com/doc/refman/8.0/en/optimizing-innodb-bulk-data-loading.html)

## 4. 补录成功以后，RocketMQ 接手复算

补录接口先负责保存基础值，RocketMQ 消费者负责后面的派生指标。按批接收变更时，消费者可以把同一个指标、同一个周期的任务适当合并。比如一批补录改了 5 月的多条日数据，月度煤耗可以按最新基础值重算一次。用户能先看到保存成功，复算进度再单独跟踪。

![RocketMQ 派生指标复算、加锁与重试时序](/blogs/energy-data-platform-architecture/assets/recalculation.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/recalculation.mmd)

面试时我会拆开讲**投递、并发和重试**。主库提交后服务突然退出，变更事件就可能没有送出去，可以用事务消息或本地事件表补上这个窗口。两台机器同时算 5 月煤耗，用 Redis 锁按业务粒度协调。结果已经提交但 ACK 丢了，消息还会回来，因此要靠幂等处理识别已经完成的事件。迟到的旧任务则可以用数据版本校验拦在结果提交之前。 [RocketMQ 事务消息](https://rocketmq.apache.org/docs/featureBehavior/04transactionmessage/) · [RocketMQ 消费重试](https://rocketmq.apache.org/docs/featureBehavior/10consumerretrypolicy/) · [Redis 分布式锁](https://redis.io/docs/latest/manual/patterns/distributed-locks/)

## 5. 两级缓存解决查得快，Binlog 处理算完后多久看得见

经营看板上，很多人在同一时间查的是同一组指标。先用 Caffeine 在 JVM 内挡住本实例的热点请求，再用 Redis 在不同实例之间共享结果。Caffeine 的配置口径是上限 **10,000 条**、TTL **5 分钟**。命中率能说明有多少请求留在短链路，P99 还要看尾部请求遇到的分片查询、回源和聚合耗时。 [Caffeine 缓存淘汰](https://github.com/ben-manes/caffeine/wiki/Eviction)

![Caffeine 和 Redis 的查询与回填流程](/blogs/energy-data-platform-architecture/assets/cache-read.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/cache-read.mmd)

看板缓存里可能已经存了整个月的趋势。5 月某天的指标变了，Canal 从 MySQL Binlog 拿到变更，失效服务按指标与日期找到受影响的键，清理 Redis 并通知各节点清理 Caffeine。这里还要把依赖该指标的聚合结果算进失效范围。 [Canal Binlog 增量订阅](https://github.com/alibaba/canal)

![Canal 订阅 Binlog 后清理两级缓存的时序](/blogs/energy-data-platform-architecture/assets/cache-invalidation.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/cache-invalidation.mmd)

最容易出问题的是**删完缓存的一瞬间**。如果从库还没有追上主库，或者旧查询仍在执行，旧数据可能再次被写回缓存。新鲜度要求高的场景，可以在失效后的回填窗口读主库，或把版本检查加到回填时。MySQL 已提交到看板读到新结果之间有一段传播时间，这就是最终一致性的窗口。

## 6. 全厂煤耗并行算，先汇总分子分母再出结果

全厂煤耗依赖各台机组的数据，机组之间的取数可以并行。串行时，请求要等各台机组依次返回。用 `CompletableFuture` 扇出后，等待主要受最慢的机组和任务排队影响。SIS 拉取走 I/O 线程池，煤耗计算走独立计算线程池，把外部接口的波动隔离开。并行度还要受 SIS 的承载能力约束。 [Java 8 CompletableFuture](https://docs.oracle.com/javase/8/docs/api/java/util/concurrent/CompletableFuture.html)

![按机组并行计算与汇总全厂煤耗](/blogs/energy-data-platform-architecture/assets/coal-consumption.svg)

[Mermaid 源文件](/blogs/energy-data-platform-architecture/assets/coal-consumption.mmd)

汇总时，先分别加总各机组的标煤耗量和供电量，再做除法并统一折算单位。等价写法是按供电量对机组煤耗加权。举个简化例子，机组 A 的煤耗是 300，供电量是 1 份，机组 B 的煤耗是 340，供电量是 3 份。两台机组汇总以后是 **330**，直接平均会得到 320。如果有机组缺数、超时，或当期总供电量为零，结果需要带状态。发电煤耗采用同样的汇总方式，分母用发电量。 [能源统计报表制度](https://www.pudong.gov.cn/zwgk/qtzcxwj-tjjzcwj/2023/53/307219.html)
