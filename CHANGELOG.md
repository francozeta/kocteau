# Changelog

## [0.3.17](https://github.com/francozeta/kocteau/compare/v0.3.16...v0.3.17) (2027-01-02)


### Features

* **brand:** refine Kocteau's optical identity ([#373](https://github.com/francozeta/kocteau/issues/373)) ([16add18](https://github.com/francozeta/kocteau/commit/16add18533b9b3fc73be64b277d129e7c4739632))
* **discovery:** rotate the full Selections catalog and show Search shortcuts ([#364](https://github.com/francozeta/kocteau/issues/364)) ([02b0f5e](https://github.com/francozeta/kocteau/commit/02b0f5e85ebe5e5006091de2d2c62a4e8b730158))
* **feed:** expand header blur behind the view menu ([c2c8c59](https://github.com/francozeta/kocteau/commit/c2c8c59233f1f78f4ff99b16cda1ae02f3b9b391))
* **home:** editorial entrance choreography and stable landing preview ([#304](https://github.com/francozeta/kocteau/issues/304)) ([37138e7](https://github.com/francozeta/kocteau/commit/37138e747c55c782482fc76de6ac0d02a5da6bd7))
* **publication:** add preview-only review documents and static pilot [skip ci] ([35da9d2](https://github.com/francozeta/kocteau/commit/35da9d26e18913543633c1cc3c6695ac863d8abe))
* **publication:** bound Markdown reads with preview identity index [skip ci] ([023c9a8](https://github.com/francozeta/kocteau/commit/023c9a8da63aa4e1ff1f07ad7a5eaa7ccaf5f07f))
* **publication:** generate paired review assets for core preview ([#330](https://github.com/francozeta/kocteau/issues/330)) ([799b8fa](https://github.com/francozeta/kocteau/commit/799b8fafeec1473b4ccb97dbe97b4ae380797741))
* **reviews:** refine editorial cards and stabilize loading layouts ([#335](https://github.com/francozeta/kocteau/issues/335)) ([444f62d](https://github.com/francozeta/kocteau/commit/444f62dcc23f94f53b4264e9d6f0e1f3bb482d1b))
* **search:** add fluid discovery canvas and seeded recommendations ([#303](https://github.com/francozeta/kocteau/issues/303)) ([0ae1a72](https://github.com/francozeta/kocteau/commit/0ae1a72f1ffe0e3298434b5ab46490ddcb30957d))
* **seo:** make root the canonical public landing while keeping private Feed ([d2091a3](https://github.com/francozeta/kocteau/commit/d2091a317b38555ebad267d6cf37c5476845dc31))
* **seo:** serve canonical landing at root for guests ([7ffd504](https://github.com/francozeta/kocteau/commit/7ffd5049077206d68078de7c1624b598657098d5))


### Bug Fixes

* **analytics:** prevent preview events from writing production metrics [skip ci] ([22839d7](https://github.com/francozeta/kocteau/commit/22839d7cefd64783e4758f7420c667a886947247))
* **auth:** bound optional shell reads and recover failed Feed ([#316](https://github.com/francozeta/kocteau/issues/316)) ([fa81fbb](https://github.com/francozeta/kocteau/commit/fa81fbb0a6a9ad6ad1019a293345fc73ffba504a))
* **auth:** bound root session verification ([#371](https://github.com/francozeta/kocteau/issues/371)) ([e82a109](https://github.com/francozeta/kocteau/commit/e82a1099f697bece1cf7443a070dd25b18821aa6))
* **auth:** make taste selection optional after profile setup ([#363](https://github.com/francozeta/kocteau/issues/363)) ([51681db](https://github.com/francozeta/kocteau/commit/51681dbd53409806ad209774be1314f293e19131))
* **auth:** preserve root and Feed during verification outage ([#318](https://github.com/francozeta/kocteau/issues/318)) ([6c4631a](https://github.com/francozeta/kocteau/commit/6c4631a6d217d816e0e900aaac4a1693f49a69a4))
* **cache:** isolate account state and expire shared starter picks ([e583c5c](https://github.com/francozeta/kocteau/commit/e583c5cd26e4343c721899f290d69d2598071e4c))
* **catalog:** authoritative catalog writes and fixed quotas (K1) ([#347](https://github.com/francozeta/kocteau/issues/347)) ([bb30ec3](https://github.com/francozeta/kocteau/commit/bb30ec3cfa82d2396ea99f57097ea9e9e1516b9c))
* **catalog:** close listener signal writes and retain source provenance ([#353](https://github.com/francozeta/kocteau/issues/353)) ([4be8c85](https://github.com/francozeta/kocteau/commit/4be8c85ebd257e5864f17b3a3ad4cbf5d4501d42))
* **catalog:** corroborate complete contributor credits ([#358](https://github.com/francozeta/kocteau/issues/358)) ([77507b1](https://github.com/francozeta/kocteau/commit/77507b1daa0f8829d81daa04c04bd6ec38fabb7f))
* **catalog:** preserve prior recording evidence ([#356](https://github.com/francozeta/kocteau/issues/356)) ([66c7af8](https://github.com/francozeta/kocteau/commit/66c7af8d429fa86079fdbb1c26bb426cf2e10db5))
* **catalog:** require complete recording search before identity admission ([#360](https://github.com/francozeta/kocteau/issues/360)) ([299c748](https://github.com/francozeta/kocteau/commit/299c74894abd673fafe0312bfdc13816d00422d7))
* **catalog:** require corroborated recording identity ([#357](https://github.com/francozeta/kocteau/issues/357)) ([5978516](https://github.com/francozeta/kocteau/commit/5978516357a2bc0c0c54b6efeab2e81673499a6d))
* **cloudflare:** configure isolated persistent preview cache and runtime variables [skip ci] ([586fab1](https://github.com/francozeta/kocteau/commit/586fab1333f4cb70495aed7d79d8ed8dafee7fe1))
* **cloudflare:** declare runtime strings as typed text bindings [skip ci] ([5815291](https://github.com/francozeta/kocteau/commit/5815291e0d42af798d16540c8c62078bd4eb2fc1))
* **cloudflare:** isolate legacy analytics and document local verification [skip ci] ([446c74d](https://github.com/francozeta/kocteau/commit/446c74de88695fff015054b75280b5f35203445a))
* **discovery:** preserve artist identity through candidate ranking ([3618b34](https://github.com/francozeta/kocteau/commit/3618b34b274b63f094bbfdf8ac3cd7967d906604))
* **discovery:** preserve distinct destinations with shared or missing artwork ([#361](https://github.com/francozeta/kocteau/issues/361)) ([a80b715](https://github.com/francozeta/kocteau/commit/a80b71564a11b54c9b8ca9adfa1a24d3d0f110d3))
* **discovery:** retry incomplete map lanes without losing candidates ([#345](https://github.com/francozeta/kocteau/issues/345)) ([8116949](https://github.com/francozeta/kocteau/commit/811694992cd90054b7cc5944ef87f5130e7db1af))
* **discovery:** stop interpreting track opens as artist preference ([#362](https://github.com/francozeta/kocteau/issues/362)) ([ca4b07f](https://github.com/francozeta/kocteau/commit/ca4b07fb9daad3c4c5f41892f7f43585b4cdbf15))
* **edge:** pin existing production KV namespace for K1 deploy ([#348](https://github.com/francozeta/kocteau/issues/348)) ([2f41fc2](https://github.com/francozeta/kocteau/commit/2f41fc2a7d423f020b02aa53f021cd3c945cdbd1))
* **edge:** publish deployment revision through static assets ([#338](https://github.com/francozeta/kocteau/issues/338)) ([0779421](https://github.com/francozeta/kocteau/commit/0779421699a081df03e08fa13d83c2c3a5dd507e))
* **feed:** consume outside taps and remove Studio from listener navigation ([d606fae](https://github.com/francozeta/kocteau/commit/d606faef8fbdb83a8071952b4f0b07c82b45fb13))
* **feed:** distinguish unavailable following relationships ([#368](https://github.com/francozeta/kocteau/issues/368)) ([8b17f29](https://github.com/francozeta/kocteau/commit/8b17f29c4e17a8cf7105d78e69c17f4c63fabe4f))
* **feed:** fail closed when recommendation RPC is unavailable ([#365](https://github.com/francozeta/kocteau/issues/365)) ([4b48297](https://github.com/francozeta/kocteau/commit/4b48297e13817c6f0f205a72e06e93012381f3a2))
* **feed:** keep signed-in navigation and load reviews without starter picks ([c23e5e0](https://github.com/francozeta/kocteau/commit/c23e5e05cbaa2e8c5cb96b4a9514f069fb37feea))
* **feed:** recover classified transient initial failures ([#350](https://github.com/francozeta/kocteau/issues/350)) ([57c88a7](https://github.com/francozeta/kocteau/commit/57c88a734cff6904e0535b88554fd9fec2f9c371))
* **feed:** stop pagination after bounded failure ([#359](https://github.com/francozeta/kocteau/issues/359)) ([8870595](https://github.com/francozeta/kocteau/commit/88705954786accbed98871a82b0712a2a12b18ce))
* **home:** generate public landing on demand with ISR ([b195cbc](https://github.com/francozeta/kocteau/commit/b195cbce0f76310a2d51c4ca5b1b741de5ff481f))
* **home:** generate public landing on demand with ISR ([c20e5e1](https://github.com/francozeta/kocteau/commit/c20e5e17b97a289bade97a12de7c3c8383c8d420))
* **perf:** measure canonical pages and reject unrelated content ([a977157](https://github.com/francozeta/kocteau/commit/a97715723eec5734d0833e6d503a5d4d79fb08cb))
* preserve canonical social image routes in edge validation [skip ci] ([fcc4330](https://github.com/francozeta/kocteau/commit/fcc433078ceb4bba7e58260bf4d81dc95981d1fb))
* **profiles:** don't cache transient failures as public 404s ([#315](https://github.com/francozeta/kocteau/issues/315)) ([2824599](https://github.com/francozeta/kocteau/commit/28245997bf51583096cb1274b93ee5310b5202f9))
* **recommendations:** quarantine inherited signals at read time ([#354](https://github.com/francozeta/kocteau/issues/354)) ([c6075eb](https://github.com/francozeta/kocteau/commit/c6075eb6ce8135f87fce1c2bb23adcc5e04e9ff7))
* **review:** protect viewer reads and preserve degraded search results [skip ci] ([db48aaf](https://github.com/francozeta/kocteau/commit/db48aafef26f1742e958532cfec76a0839501f55))
* **review:** share starter pools and validate profile revalidation [skip ci] ([f925c06](https://github.com/francozeta/kocteau/commit/f925c0661abd08954264303f8cab2047e27db08a))
* **search:** rank local candidates before branch limits ([d66a02a](https://github.com/francozeta/kocteau/commit/d66a02a8f4e38994520591bed974512381eddbdf))
* **search:** rank local candidates before limiting results ([1640b75](https://github.com/francozeta/kocteau/commit/1640b756eafee42ae26e8c87fa78de016e6f9cb2))
* **search:** retain readiness and recover failed phases explicitly ([9ccf739](https://github.com/francozeta/kocteau/commit/9ccf7394499f7264609aa8de19ae5f7998f6bd0e))
* **seo:** align compact canonicals and retire track index ([20a3b70](https://github.com/francozeta/kocteau/commit/20a3b70b3ba720da225bcac922da79df80012387))
* **seo:** reinforce Kocteau brand identity ([#340](https://github.com/francozeta/kocteau/issues/340)) ([6963157](https://github.com/francozeta/kocteau/commit/6963157d7e60365eb48e0d099a4e12a21f9e6391))
* **seo:** retire obsolete track index and align canonical breadcrumbs ([1c115b4](https://github.com/francozeta/kocteau/commit/1c115b4b23ac79abd04179a911784398430522b1))
* **seo:** verify legacy redirects and retire stale URL contracts ([38b303f](https://github.com/francozeta/kocteau/commit/38b303f4ad0fc6f8e50b0abe9db2eb92cfc8c5c0))
* **shell:** drop obsolete header action prop ([05c5d53](https://github.com/francozeta/kocteau/commit/05c5d53c55188c0ddc8437589df5ad85ee2ccbcb))
* **shell:** keep backdrop blur active through drawer reversals ([0f93aeb](https://github.com/francozeta/kocteau/commit/0f93aebebd75989631104dd41c9ce7027a980088))
* **sidebar:** restore classic mobile overlay navigation ([e151d18](https://github.com/francozeta/kocteau/commit/e151d18956f292a7d8f027d47e751700ba0745a6))
* **starter:** keep collection membership from multiplying taste ([9e85197](https://github.com/francozeta/kocteau/commit/9e85197a59a989f90c04ff92a6136e4073de246b))
* **test:** bridge real Sentry SDK exports and test ESM fixture linker [skip ci] ([b5b86f1](https://github.com/francozeta/kocteau/commit/b5b86f1090d94c6f6f946eca5b1aa3d0f90ba95e))
* **test:** complete music and catalog fixture export contracts [skip ci] ([b760809](https://github.com/francozeta/kocteau/commit/b760809d8010ca8308e3cab2279c633a7af3cc02))
* **test:** declare fixture ESM exports and satisfy Worker lint [skip ci] ([5d2cdb6](https://github.com/francozeta/kocteau/commit/5d2cdb61276d19fe9e705b986d49ef5d3d4eef63))
* **web:** recover initial asset version skew ([#355](https://github.com/francozeta/kocteau/issues/355)) ([559e5a2](https://github.com/francozeta/kocteau/commit/559e5a2a96aad6a8bba2234ddbe4a340f499918b))
* **web:** refine album identity and track list ([#342](https://github.com/francozeta/kocteau/issues/342)) ([011a43d](https://github.com/francozeta/kocteau/commit/011a43d567c54fc9a2f0dfd902f2b08ea8f8cb14))
* **web:** refine discovery search and canvas navigation ([#343](https://github.com/francozeta/kocteau/issues/343)) ([fba08ac](https://github.com/francozeta/kocteau/commit/fba08accbddccab8aee17bdaee24ce2e0f64c530))
* **web:** retire public contributor documentation ([#341](https://github.com/francozeta/kocteau/issues/341)) ([83a4610](https://github.com/francozeta/kocteau/commit/83a4610448c38a1b0207c18344c5579a225f694e))
* **web:** stabilize reading, canonical URLs and automatic replies ([#336](https://github.com/francozeta/kocteau/issues/336)) ([aa6dc07](https://github.com/francozeta/kocteau/commit/aa6dc072cd73a745538e2b3af0c26da78afe4148))
* **workers:** isolate request I/O and enforce private edge response policy [skip ci] ([10eb749](https://github.com/francozeta/kocteau/commit/10eb7496fbc0c4a7753229721d00bdfdf494a90c))
* **workers:** preserve failure cooldown without sharing request I/O [skip ci] ([5a9d296](https://github.com/francozeta/kocteau/commit/5a9d29638212fe79e497e98a9dc1087fbe5d2edc))


### Performance

* bound shared loader maintenance and expensive ingress [skip ci] ([d216a7d](https://github.com/francozeta/kocteau/commit/d216a7d96042d86841c27f124248e115d5c8c4e6))
* **catalog:** load the track music map on demand ([#327](https://github.com/francozeta/kocteau/issues/327)) ([8c81835](https://github.com/francozeta/kocteau/commit/8c818357b97c5aedc223a0c3e8d4cee164e5b8fc))
* **catalog:** put reviews first and reuse stored artist identity ([#328](https://github.com/francozeta/kocteau/issues/328)) ([0750772](https://github.com/francozeta/kocteau/commit/0750772159b4dde80903c9cdaac6fe38bd1923fc))
* **catalog:** reuse provider reads and remove redundant labeler ([ba90846](https://github.com/francozeta/kocteau/commit/ba9084601b8a351e13cfc463d12f96af0d55cc97))
* **cloudflare:** bound public crawler and provider traffic before origin work [skip ci] ([b4f9eb5](https://github.com/francozeta/kocteau/commit/b4f9eb57e5bba69d9ab5bb1ed4d4f92ddaecdb2b))
* consolidate canonical review identity and cache invalidation [skip ci] ([8245142](https://github.com/francozeta/kocteau/commit/8245142ec91848baa2845146cabf5e7520c36c58))
* defer noncritical widgets and attribute client chunks [skip ci] ([a611910](https://github.com/francozeta/kocteau/commit/a611910af7632fe50da0fd5d3e23ce238c0ac307))
* **discovery:** defer the starting gallery until needed ([#366](https://github.com/francozeta/kocteau/issues/366)) ([e7828de](https://github.com/francozeta/kocteau/commit/e7828de4e7c45e506e179e08a01dfcf450975d30))
* **edge:** isolate provider resolver bursts from search ([#329](https://github.com/francozeta/kocteau/issues/329)) ([6bf31be](https://github.com/francozeta/kocteau/commit/6bf31be8efc4782d5f63d37a789a47a3d9232b65))
* **edge:** skip rendering for unserved CMS and root PHP paths ([#331](https://github.com/francozeta/kocteau/issues/331)) ([e513e12](https://github.com/francozeta/kocteau/commit/e513e1261b524fae45f2b3ad665722f5c5a7c5db))
* eliminate duplicate crawler origin probe; gate interactive reads at edge [skip ci] ([c154f0a](https://github.com/francozeta/kocteau/commit/c154f0ac973c5ab815c909445a5251a4318ff352))
* **invariants:** bound provider metadata and add generative regression contracts [skip ci] ([b5e1a5c](https://github.com/francozeta/kocteau/commit/b5e1a5c449c8a9aeb1b7389ec51f601a7794d283))
* **navigation:** defer library collections and share discovery seed reads ([5acc337](https://github.com/francozeta/kocteau/commit/5acc337a459c69d2f1d1243377d63b452cbe8afe))
* **navigation:** ship reviews feed, session, profile, library and search ([#334](https://github.com/francozeta/kocteau/issues/334)) ([1e483e2](https://github.com/francozeta/kocteau/commit/1e483e27d055043fb992616617d54ed50ae70c37))
* **navigation:** ship reviews feed, session, profile, library and search improvements ([1e483e2](https://github.com/francozeta/kocteau/commit/1e483e27d055043fb992616617d54ed50ae70c37))
* **profile:** share public reads and retain the previous list during navigation ([550e974](https://github.com/francozeta/kocteau/commit/550e974c39e387101623ea9014b41ee472e0a651))
* **publication:** isolate public route recovery and document migration [skip ci] ([5456786](https://github.com/francozeta/kocteau/commit/54567860607429dc59ae10fa78e736c5362bad19))
* **reviews:** keep the feed visible during list navigation and avoid duplicate prefetch ([fb41d0b](https://github.com/francozeta/kocteau/commit/fb41d0b52e00f567355dc923d35cdd74f52ad193))
* **reviews:** narrow like cache invalidation [skip ci] ([e7a5255](https://github.com/francozeta/kocteau/commit/e7a5255d5c914d95fd8b471076e5c718eb378416))
* **reviews:** render guest review before comments ([#369](https://github.com/francozeta/kocteau/issues/369)) ([e870a02](https://github.com/francozeta/kocteau/commit/e870a0282f4aefa5da6830f451f660c83790cfec))
* **search:** compare single catalog request in preview [skip ci] ([ab63a5a](https://github.com/francozeta/kocteau/commit/ab63a5ad5bfcbf4b82169db2376732bd7a6cee4a))
* **search:** consolidate local RPC and isolate Deezer adapter [skip ci] ([04dc04a](https://github.com/francozeta/kocteau/commit/04dc04ab799b2548b85372449eff9662df445fe5))
* **shell:** reuse viewer roles and simplify mobile reading ([2e5e8c1](https://github.com/francozeta/kocteau/commit/2e5e8c18c02c9e6eaf70aa05e42e74bbb5abb296))
* **shell:** share notification delivery and synchronize drawer blur ([b9e6cbf](https://github.com/francozeta/kocteau/commit/b9e6cbf69db5099859f9949dc4b900e78a5d7711))
* simplify route warming, defer optional telemetry and bypass static assets [skip ci] ([7188099](https://github.com/francozeta/kocteau/commit/71880993d34f49fb937290c41d61a2b64b404a70))
* **track:** overlap viewer reads with catalog relationships ([#370](https://github.com/francozeta/kocteau/issues/370)) ([7ea12da](https://github.com/francozeta/kocteau/commit/7ea12da486c4e90824c595c97c71d2fd722d98f5))
* warm navigation on intent instead of viewport [skip ci] ([7057b84](https://github.com/francozeta/kocteau/commit/7057b843a4dc687303e16eb2787ed61c6db37bc0))


### Documentation

* **architecture:** record integrated state and SEO review ([fd588be](https://github.com/francozeta/kocteau/commit/fd588bebf0ec9faa59c95bffc6440f2e3e4930f6))
* **architecture:** record review previews and live verification ([0248952](https://github.com/francozeta/kocteau/commit/024895241b08b9fc693dc517e9ae8d30b6b58cc0))
* **current:** mark local foundations ready for review ([7109b54](https://github.com/francozeta/kocteau/commit/7109b54f60d6593747477c40b414598303c3bf1b))
* **current:** prepare foundations for PR and preview review ([9f5bf41](https://github.com/francozeta/kocteau/commit/9f5bf4191eab8277a2b468fd5f85e365c9562aa4))
* **discovery:** align offline evaluation with identity foundations ([69e0d1d](https://github.com/francozeta/kocteau/commit/69e0d1dfde12a21b01cf386ecde5cc9e9545625a))
* **engineering:** define edge-first operating contract [skip ci] ([8b78c92](https://github.com/francozeta/kocteau/commit/8b78c925912af7aad517dc34ad83b95e26b65820))
* **engineering:** define edge-first operating contract [skip ci] ([850f67a](https://github.com/francozeta/kocteau/commit/850f67afa3cea18170e8bbd0362c858fc7b918c5))
* **home:** link build reliability review ([3ad108e](https://github.com/francozeta/kocteau/commit/3ad108e05f134b9802b8fb3d1b5b5143ffb67e63))
* **invariants:** record proof obligations, counterexamples and release gates [skip ci] ([d348ef6](https://github.com/francozeta/kocteau/commit/d348ef62f49ee5251d6b13433bf2225dc8a8f163))
* **operations:** record bounded edge follow-up [skip ci] ([49c9491](https://github.com/francozeta/kocteau/commit/49c9491576fe78b7737aaa46a17ebc2e8d7b30db))
* **operations:** update verified security state [skip ci] ([605674b](https://github.com/francozeta/kocteau/commit/605674b8b80604745c2bd0926ff3e5ea568a3844))
* **perf:** record first-paint measurements and release limitations [skip ci] ([ebfdb89](https://github.com/francozeta/kocteau/commit/ebfdb891da75ac91e7308af15aaae8d13c3f7cb9))
* reconcile FIX with current crawler and simplification candidate [skip ci] ([8b4dfc6](https://github.com/francozeta/kocteau/commit/8b4dfc6037e58d5bb366563e56bd15c87a953298))
* record core release validation and CPU measurement limits [skip ci] ([6a12aaa](https://github.com/francozeta/kocteau/commit/6a12aaa5b34b5e203a9891e6320567c6ac809fad))
* record crawler regression and 344 passing tests [skip ci] ([17d11a9](https://github.com/francozeta/kocteau/commit/17d11a9e833730f1ee159a77bfa76e70b69cbebd))
* **recovery:** align active stage and next milestone [skip ci] ([98bc8d1](https://github.com/francozeta/kocteau/commit/98bc8d10dc8aad90524af6de2dd2910df72c401b))
* **recovery:** challenge static publication boundaries and record successful compatibility build [skip ci] ([91dac77](https://github.com/francozeta/kocteau/commit/91dac7738f9b5c9fe69fc40911f8fdf0ce3f27f6))
* **recovery:** enforce Supabase Free and record MDX compatibility gate [skip ci] ([fd57a50](https://github.com/francozeta/kocteau/commit/fd57a50a387f7d8846e59fa8c1d7d5ce2396db51))
* **recovery:** record Cloudflare preview preflight [skip ci] ([1f2c39d](https://github.com/francozeta/kocteau/commit/1f2c39dd328647d8c60271c4fc7300c86ebff12b))
* **recovery:** record cost-first candidate and developer evidence [skip ci] ([6fff2ce](https://github.com/francozeta/kocteau/commit/6fff2cee2892995261efff39536a65fc92d198d9))
* **recovery:** record CPU incident and prioritize measurable fixes [skip ci] ([2e5fb83](https://github.com/francozeta/kocteau/commit/2e5fb8346757b6c653239ad6e5b016e45730b962))
* **recovery:** record isolated route-index verification [skip ci] ([840ec0f](https://github.com/francozeta/kocteau/commit/840ec0fc23b2364c4fa3c26941da849b9d125260))
* **recovery:** record native Cloudflare build attempt [skip ci] ([25cf944](https://github.com/francozeta/kocteau/commit/25cf944bf405e07b23a83d333c7f95507c047425))
* **recovery:** record reproducible adapter capture attempt [skip ci] ([38d3861](https://github.com/francozeta/kocteau/commit/38d3861b19290f42baf3df3bbbc87e49edfb2e81))
* **recovery:** stage Cloudflare stabilization before public publication [skip ci] ([03776ad](https://github.com/francozeta/kocteau/commit/03776adabad82d9f3f786caa1c3be0d0579009b8))
* **release:** record canonical production branch [skip ci] ([38bfe95](https://github.com/francozeta/kocteau/commit/38bfe95fde1898f0aa8463a16bd6b1db0f224871))
* **review:** record audit findings and verification gates [skip ci] ([edbdd6c](https://github.com/francozeta/kocteau/commit/edbdd6ce58b1cac7006823a23839fb959dc781d6))
* **reviews:** record candidate freshness tradeoff [skip ci] ([79b1812](https://github.com/francozeta/kocteau/commit/79b1812356b9cf84c4da6efee30ebdffb1387296))
* **reviews:** record candidate freshness tradeoff [skip ci] ([abb79a9](https://github.com/francozeta/kocteau/commit/abb79a925f7be3bd2b1dd05c9010d15f99e7d2c3))
* **search:** align retrieval candidate with verified foundations ([5b4a9bd](https://github.com/francozeta/kocteau/commit/5b4a9bdff8ef69145b09c48f910bdacf8db1af3c))
* **security:** record bounded verification and rate-limit parity [skip ci] ([1e8ec90](https://github.com/francozeta/kocteau/commit/1e8ec90f508ba6d0ebb0bc4f3c2748901099a5df))
* **security:** record edge closure and provisional resource gates [skip ci] ([3eb159c](https://github.com/francozeta/kocteau/commit/3eb159c24b6a9c4db11b04d70a86e4dfeebfc7dc))
* **test:** record Windows failures and linker regression evidence [skip ci] ([e986d18](https://github.com/francozeta/kocteau/commit/e986d18308b75655a55e69a1160b5b6d571e97d7))


### Refactors

* **architecture:** unify canonical URLs and discovery reliability ([c04d941](https://github.com/francozeta/kocteau/commit/c04d941bba28224fb46cfdefe22d8ebaf8f4bc74))
* **navigation:** remove global route motion while preserving canvas layering ([#367](https://github.com/francozeta/kocteau/issues/367)) ([eec1409](https://github.com/francozeta/kocteau/commit/eec1409050345ad3d4a8e43ebdef952fca1c4377))
* **publication:** retain Markdown as sole agent representation [skip ci] ([faa619f](https://github.com/francozeta/kocteau/commit/faa619f5e8991d1b40006f21ccd3e4e9943e04e4))
* **seo:** unify canonical music and review URL segments ([6d85626](https://github.com/francozeta/kocteau/commit/6d85626103c8203a8a7ba40c0ea0134db0277f30))
* simplify review lifecycle and bound feed reads [skip ci] ([6cc4aab](https://github.com/francozeta/kocteau/commit/6cc4aabc250184b8054607f317ad09d48958c65c))
* **studio:** retire generative context ([#352](https://github.com/francozeta/kocteau/issues/352)) ([8ac45f0](https://github.com/francozeta/kocteau/commit/8ac45f03b56a29d05b3a3580143c77515a86c772))
* **studio:** retire recommendation dashboards and behavioral analytics ([#351](https://github.com/francozeta/kocteau/issues/351)) ([408e8eb](https://github.com/francozeta/kocteau/commit/408e8eb610d0a3fca3a133fa84342671a9b07c4a))
* unify canonical catalog and review readers [skip ci] ([d43e305](https://github.com/francozeta/kocteau/commit/d43e30550a4801594e5c4d9ff6d0e4f5b33fb16b))


### Tests

* align catalog fixtures with shared indexed reader [skip ci] ([3b3a88c](https://github.com/francozeta/kocteau/commit/3b3a88cc75e5a7d9ccbfcf25ab228e52f90057bd))
* **discovery:** add private preview ranking lab ([b21c2fe](https://github.com/francozeta/kocteau/commit/b21c2fe332efac284c25552ba770c9384bd112f2))
* **discovery:** compare current ranking and MMR in a preview lab ([712435a](https://github.com/francozeta/kocteau/commit/712435aba0b1851541c3ffe6b120b9440eee82cc))
* **discovery:** compare offline MMR and current ranking ([5852ae2](https://github.com/francozeta/kocteau/commit/5852ae2007d4943d47365d8aaf0a5a8f8d4e79fa))
* **home:** cover unavailable build reads and runtime ISR recovery ([2023e3a](https://github.com/francozeta/kocteau/commit/2023e3a1be8c6cb5717fd6bbcec1c2494827ab55))
* **seo:** assert canonical path independently of test origin ([91cc868](https://github.com/francozeta/kocteau/commit/91cc8680da78bc4d7a86b59f8a4d52fb4e16fe25))
* **seo:** normalize root canonical trailing slash in browser checks ([f36a8f8](https://github.com/francozeta/kocteau/commit/f36a8f8a30efb4978be308586a7e41afade2e534))
* **seo:** parse canonical URL consistently across Next serializations ([07c8cce](https://github.com/francozeta/kocteau/commit/07c8ccef8d06411c64c307c07ccb2e34c4a5d7a7))
* **workers:** exercise edge admission and private RSC responses [skip ci] ([83279eb](https://github.com/francozeta/kocteau/commit/83279eb94de3b8b013914ecdfb079dc141a66a5a))


### Build System

* **cloudflare:** allow required workerd install script [skip ci] ([b172e8c](https://github.com/francozeta/kocteau/commit/b172e8cc6c66b9107753bff78220c59b19425e71))
* **cloudflare:** capture and pin generated adapter configuration [skip ci] ([0e7b8ed](https://github.com/francozeta/kocteau/commit/0e7b8ed2be3989ca2b58653a693edfdce33fd24a))
* **cloudflare:** persist pinned vinext configuration and lockfile [skip ci] ([313e6c7](https://github.com/francozeta/kocteau/commit/313e6c7bc04a7599138988eb42add1ffcbd2e40d))

## [0.3.16](https://github.com/francozeta/kocteau/compare/v0.3.15...v0.3.16) (2026-11-08)


### Features

* **catalog:** preserve source evidence and retry history ([#205](https://github.com/francozeta/kocteau/issues/205)) ([ce7eb76](https://github.com/francozeta/kocteau/commit/ce7eb7604fb906a8c1f62faeb8e109a691d13a66))
* **landing:** show Open app for signed-in visitors without dynamic public HTML ([1f56006](https://github.com/francozeta/kocteau/commit/1f560063272e9aaea74221d80e98f869f7b76dc4))
* **perf:** trace public read queue and response stages ([efa6e5b](https://github.com/francozeta/kocteau/commit/efa6e5ba2fb8a9cbd458213b1cc5a8457f4e8835))
* polish search action dock and improve mobile navigation experience ([2c8c444](https://github.com/francozeta/kocteau/commit/2c8c444c146d052789c3415484e4234a31c4f375))
* **routing:** authenticated / Feed and public /home landing ([cfc1275](https://github.com/francozeta/kocteau/commit/cfc1275a825a84cc51933c22fd42f2dfb6b6495e))
* **routing:** authenticated Feed at / and public landing at /home ([d45fd18](https://github.com/francozeta/kocteau/commit/d45fd18daab0959bf3f937c4e5f4d3599ce49452))
* **sidebar:** interruptible mobile reveal with unified shell ([#299](https://github.com/francozeta/kocteau/issues/299)) ([e3cd565](https://github.com/francozeta/kocteau/commit/e3cd565b16e4adea44626ec3763450a811208f24))
* **sidebar:** native-feeling mobile underlay reveal ([#294](https://github.com/francozeta/kocteau/issues/294)) ([5a6e20f](https://github.com/francozeta/kocteau/commit/5a6e20f069e0cb9e41a23bf510c1a86227d0904c))
* **studio:** clarify context progress ([#210](https://github.com/francozeta/kocteau/issues/210)) ([83fa943](https://github.com/francozeta/kocteau/commit/83fa943840b3a9ba3d19671dfe410b971b6a7da8))
* **studio:** connect drafts to catalog research ([#207](https://github.com/francozeta/kocteau/issues/207)) ([96af63b](https://github.com/francozeta/kocteau/commit/96af63b93150cc5dfb94efc459042dbc7520d9d2))
* **studio:** integrate source-backed curation ([#209](https://github.com/francozeta/kocteau/issues/209)) ([67403df](https://github.com/francozeta/kocteau/commit/67403df3e9c6d4d9da22961f82f79d08c73909d6))
* **web:** add progressive blur to mobile headers ([88a029b](https://github.com/francozeta/kocteau/commit/88a029b7a74c43f1b97cc3280b4b28bd8e9a3c3a))
* **web:** clarify search discovery and navigation ([#204](https://github.com/francozeta/kocteau/issues/204)) ([7ddbf7b](https://github.com/francozeta/kocteau/commit/7ddbf7b703cb7b61ce305c164686cf9914eb5e8a))
* **web:** floating Search morph with persistent return navigation ([d6267f2](https://github.com/francozeta/kocteau/commit/d6267f2a9e49f56c69eb161458496fd5aeedd67a))
* **web:** independent Search capsule with persistent return route ([be81923](https://github.com/francozeta/kocteau/commit/be81923f5e6c8edee3a2adde05abcb78315d0a24))
* **web:** match mobile discovery filter chips to dock styling ([6321cb9](https://github.com/francozeta/kocteau/commit/6321cb929237108244810d90f21407c98c5627fc))
* **web:** morph persistent mobile dock into Search with shared layout ([b52abf7](https://github.com/francozeta/kocteau/commit/b52abf74bac9c4b6f2f1b68e80f4e99cba3f9d3a))
* **web:** refine mobile header spacing and bottom progressive blur ([9438f46](https://github.com/francozeta/kocteau/commit/9438f468e8a724e255877217ae9d1933ec93a716))
* **web:** unify mobile Search dock with bottom bar surfaces ([850771f](https://github.com/francozeta/kocteau/commit/850771f5d80f66d4aa28d107b24f46b9354e728f))


### Bug Fixes

* **cache:** preserve public reads and reuse provider lookups ([#239](https://github.com/francozeta/kocteau/issues/239)) ([bdcc1e6](https://github.com/francozeta/kocteau/commit/bdcc1e6ffad90d5671b1d786a05a04258ecee77b))
* **public-reads:** allow measured cloud cold-start latency ([b471653](https://github.com/francozeta/kocteau/commit/b4716532c6dad3f014f25e61ed6a2038f453a970))
* **reviews:** recover anonymous lists after read failures ([#241](https://github.com/francozeta/kocteau/issues/241)) ([aedac0d](https://github.com/francozeta/kocteau/commit/aedac0d15d1731ccae89e2a935c33fe12a954980))
* **routes:** address recovery review and verification gaps ([ade19e4](https://github.com/francozeta/kocteau/commit/ade19e4cf24c56706233342b4ea130d6b71b4921))
* **routes:** recover canonical pages from public read failures ([8543794](https://github.com/francozeta/kocteau/commit/8543794b6e075d7395aa26b412683ef674c720f3))
* **routes:** recover canonical pages from public read failures ([#266](https://github.com/francozeta/kocteau/issues/266)) ([62763aa](https://github.com/francozeta/kocteau/commit/62763aadf957bad8e8b36fa28645d630eb56b144))
* **search:** bound starter catalog wait without blocking route ([e8fa828](https://github.com/francozeta/kocteau/commit/e8fa82822d9d293b5bc4f057547d58e29b354249))
* **search:** bound typing requests and recover discovery state ([e372b81](https://github.com/francozeta/kocteau/commit/e372b81625e88781fe08f8aec2417ac58c164a29))
* **search:** guard cover cache and defer canvas resize during drags ([581f0c7](https://github.com/francozeta/kocteau/commit/581f0c79f7d351fc21f574734b2e90ab91e52bd2))
* **search:** preserve refresh health and cancel independent waiters ([fe2ebb4](https://github.com/francozeta/kocteau/commit/fe2ebb4fa61812eb00b412be1a2cbd8b45061642))
* **search:** recover discovery state and bound typing requests ([#223](https://github.com/francozeta/kocteau/issues/223)) ([578f59e](https://github.com/francozeta/kocteau/commit/578f59e02265b28ca74e8476129e2f0727e5d495))
* **search:** refine mobile fades and filter controls ([#203](https://github.com/francozeta/kocteau/issues/203)) ([a0de952](https://github.com/francozeta/kocteau/commit/a0de952ce9c38390a911298d52a422d1042da1a1))
* **seo:** permit public discovery crawlers and harden sitemap ([#273](https://github.com/francozeta/kocteau/issues/273)) ([221538d](https://github.com/francozeta/kocteau/commit/221538d0ad7c4b7c1ef88ad43476da0877e7ee00))
* **sidebar:** keep outline nav icons and disable mobile tooltips ([4397873](https://github.com/francozeta/kocteau/commit/4397873ff7e21dd8cd13b48eadc39536f76643a1))
* **ui:** match document and browser backgrounds to each page ([#283](https://github.com/francozeta/kocteau/issues/283)) ([11d9781](https://github.com/francozeta/kocteau/commit/11d9781709dd2289de56d5a39bacfba5ce3dc43b))
* **web:** extend progressive blur and refine mobile landing header ([8bb4e73](https://github.com/francozeta/kocteau/commit/8bb4e737b38a27cae7e5e980f004ef6f0fcff655))
* **web:** keep progressive header blur subtle and content readable ([fa35272](https://github.com/francozeta/kocteau/commit/fa35272e66c1f0fb56a4d959623f739f331a01f3))
* **web:** lower mobile reviews heading below header blur ([a9f1de3](https://github.com/francozeta/kocteau/commit/a9f1de3a02fe782247e8fff2e3f9954eed4f04be))
* **web:** match review detail routes without fragile regex escaping ([772be66](https://github.com/francozeta/kocteau/commit/772be66f58759fced770b9d978cd87995c486f28))
* **web:** persist primary dock across Search and review details ([6c47b8e](https://github.com/francozeta/kocteau/commit/6c47b8e29359c4beaa1a79d09e88b6dc20dfda80))
* **web:** preserve review drafts and organize product flows ([10af8eb](https://github.com/francozeta/kocteau/commit/10af8ebe57fd266af75b379ee555ebba3f765f28))
* **web:** return Search to Feed with a stable outline Home icon ([12a075b](https://github.com/francozeta/kocteau/commit/12a075b0933e72d3c541e50311687da9f74d2e9e))
* **web:** reuse existing Kocteau back icon for Search return ([311881e](https://github.com/francozeta/kocteau/commit/311881e61085810ceb6729a213ce79243d5522f6))
* **web:** soften progressive mobile header blur ([847655d](https://github.com/francozeta/kocteau/commit/847655d947d9d10db8c5b947096ef4f2abb8492f))
* **web:** track previous Search route with guarded state update ([3a09ece](https://github.com/francozeta/kocteau/commit/3a09ece7942a330a35221c4648f97d5adbdbee44))


### Performance

* bound external search work and expose stage timings ([e45e39a](https://github.com/francozeta/kocteau/commit/e45e39ac458c5444d213609f08c75541552dee3d))
* colocate backend with Supabase and reuse catalog links ([1876959](https://github.com/francozeta/kocteau/commit/187695914138ac06932626d2e4ff643817aec88b))
* display local search results while the external catalog loads ([#214](https://github.com/francozeta/kocteau/issues/214)) ([b28050c](https://github.com/francozeta/kocteau/commit/b28050c208ae6845a8b7cc1ad9318392b2f6e39d))
* **feed:** bundle authenticated reads and preserve recovery ([094d094](https://github.com/francozeta/kocteau/commit/094d094b7f823ed448e5df3012931591593fc4f3))
* **music:** paginate discussions and aggregate review ratings ([#219](https://github.com/francozeta/kocteau/issues/219)) ([0ebf3d9](https://github.com/francozeta/kocteau/commit/0ebf3d9e53f658a5b9cd6e4b457807fc53077212))
* **music:** reuse track reads and overlap recommendation sources ([35d2512](https://github.com/francozeta/kocteau/commit/35d2512fddce04e67a9b0c1c7048448c7927ea18))
* **public-reads:** bound data work and coalesce catalog refreshes ([93baae3](https://github.com/francozeta/kocteau/commit/93baae317f55571b6408bee4257a930bfe263ed7))
* **public-reads:** bound data work and coalesce catalog refreshes ([e508968](https://github.com/francozeta/kocteau/commit/e5089686c46782dabcf0518315e1444af76b5e6c))
* **public-reads:** bound data work and trace read stages ([93baae3](https://github.com/francozeta/kocteau/commit/93baae317f55571b6408bee4257a930bfe263ed7))
* **reviews:** defer the closed review editor ([#270](https://github.com/francozeta/kocteau/issues/270)) ([e7718b4](https://github.com/francozeta/kocteau/commit/e7718b4e2eca79becdf85d91492ca3d15aa41124))
* **reviews:** lazy-load comments UI and reduce idle client work ([#278](https://github.com/francozeta/kocteau/issues/278)) ([8587fea](https://github.com/francozeta/kocteau/commit/8587fea237b9b317355ebf679a7ec33d7ffd8f3b))
* **reviews:** stream content before slow public data ([#277](https://github.com/francozeta/kocteau/issues/277)) ([f7d8ba5](https://github.com/francozeta/kocteau/commit/f7d8ba57c61f3e8e8c0209c8aecefc767dc7b6de))
* **routes:** reduce canonical navigation origin reads ([#268](https://github.com/francozeta/kocteau/issues/268)) ([a772ab1](https://github.com/francozeta/kocteau/commit/a772ab1274fc63923ec4524cac4e9846ec4b83fc))
* **search:** limit cover uploads and mobile blur composition ([092d3de](https://github.com/francozeta/kocteau/commit/092d3deef2662f5defd6d08d2a15a3b9e706b491))
* **search:** skip stale sphere matrix work and repeated cover loads ([58aa10d](https://github.com/francozeta/kocteau/commit/58aa10d1b0c363bd77bc9c618c9cf7b61d1c19ea))
* **starter:** hydrate public content after ranking ([#257](https://github.com/francozeta/kocteau/issues/257)) ([6c7d4ca](https://github.com/francozeta/kocteau/commit/6c7d4cafa75dc1f849a325d217ce800b219887e1))
* **tracing:** correlate sampled request journeys ([#264](https://github.com/francozeta/kocteau/issues/264)) ([52932a5](https://github.com/francozeta/kocteau/commit/52932a534552e23ad264c56c747a6a4f90108428))
* **tracing:** correlate sampled server tasks and public reads ([bfed5cb](https://github.com/francozeta/kocteau/commit/bfed5cbb6114d831a85386687f72e2819219898b))
* **web:** keep editorial reads off primary home and feed rendering ([9265b50](https://github.com/francozeta/kocteau/commit/9265b506a3e6dba59e8612198d5f63a224b8b5a3))
* **web:** smooth vertical canvas drag and reversible dock transitions ([e1e3019](https://github.com/francozeta/kocteau/commit/e1e3019cf1cb51477cdd528da61a20c3ef283174))


### Documentation

* align Feed, landing, and dock contract with canonical routes ([1c68a69](https://github.com/francozeta/kocteau/commit/1c68a69c96d2ab3157ae31796afd6005bd669e46))
* **cache:** record integrated production verification ([b66930d](https://github.com/francozeta/kocteau/commit/b66930d5b9317398e0fa5181327c25d933b5af04))
* **design:** codify outline navigation and desktop-only tooltips ([3aca57d](https://github.com/francozeta/kocteau/commit/3aca57d65a4c74391bf374b4d061e2e5d08400b6))
* **feed:** record verified bundle rollout and remaining limits ([fe205a1](https://github.com/francozeta/kocteau/commit/fe205a1e887ff0882cf01f74930554163e8a6246))
* link reliability investigation pull request ([18ac8dd](https://github.com/francozeta/kocteau/commit/18ac8dda0e50a3f9d4d65be8762caa6c02a3c362))
* **perf:** clarify capacity limits and investigation handoff ([a461be3](https://github.com/francozeta/kocteau/commit/a461be3a823dfbbadbbde82c6d4cea3fa69a9a5d))
* **perf:** clarify tracing delivery handoff ([c48d71c](https://github.com/francozeta/kocteau/commit/c48d71ce2feedfe156eea54ceccfc5c38ab59d83))
* **perf:** prioritize end-to-end reliability evidence ([b443b90](https://github.com/francozeta/kocteau/commit/b443b9042a7dd938e59c0c190c0c2c8ffbd4b33a))
* **perf:** record canonical route latency investigation ([42442b3](https://github.com/francozeta/kocteau/commit/42442b3117eb10ca514825c7ac7e5f8b02f118da))
* **perf:** record capacity audit and recovery ([e373277](https://github.com/francozeta/kocteau/commit/e373277f2be0135a8e2f62fe174907f536011a3e))
* **perf:** record read-stage evidence and staged delivery ([472dab9](https://github.com/francozeta/kocteau/commit/472dab93f0aa734e044606487aac3319e1cb26dd))
* **perf:** record reproduced canonical read failures ([f567f75](https://github.com/francozeta/kocteau/commit/f567f7520edeae0018be43d6064eb1970fa49cda))
* **perf:** record verified primary-render rollout ([bdc419d](https://github.com/francozeta/kocteau/commit/bdc419de205d998e1440dd9fc6412e66e9c019ff))
* **perf:** record verified starter rollout and SQL limits ([ecdbc9a](https://github.com/francozeta/kocteau/commit/ecdbc9ab8bb0b8a504ee9fa9c195043678fc7f95))
* **repo:** record integrated audit and deployment verification ([b9de271](https://github.com/francozeta/kocteau/commit/b9de271554a0defbeb2032ddff44cf873f617c73))
* **reviews:** record verified anonymous production recovery ([35be7d9](https://github.com/francozeta/kocteau/commit/35be7d9a71b46925dedcc4db7c332a31aa3cd914))
* **routing:** document private root and canonical public /home ([260b1f8](https://github.com/francozeta/kocteau/commit/260b1f890f79050a602979ff3acdefd12a8cc1a8))
* **search:** distinguish deployment status from smoke evidence ([fe0a679](https://github.com/francozeta/kocteau/commit/fe0a67954b0123f82f279dadf4b187c338e91f42))
* **search:** record production recovery and staged rollout status ([7a85b3a](https://github.com/francozeta/kocteau/commit/7a85b3a5a13c2e596c11e4de5995ed102b3dd222))
* **search:** record verified production recovery ([#224](https://github.com/francozeta/kocteau/issues/224)) ([8c1dd93](https://github.com/francozeta/kocteau/commit/8c1dd936e94762abb625ca509af6e6c4aa9ce813))
* **search:** separate deployment and smoke evidence ([#225](https://github.com/francozeta/kocteau/issues/225)) ([f695d7f](https://github.com/francozeta/kocteau/commit/f695d7f5a97373899fda4739380260ff8b6bf69f))
* **search:** state deployment and unversioned smoke observations separately ([d58dc38](https://github.com/francozeta/kocteau/commit/d58dc3841c072b69f484a4409bbb46c5f764569e))
* **tracing:** retain durable verification outcomes ([263feec](https://github.com/francozeta/kocteau/commit/263feec63eef0f83501168433b4fcbad47d9e2ca))
* **web:** draft public changelog for v0.3.15 ([#201](https://github.com/francozeta/kocteau/issues/201)) ([78194d1](https://github.com/francozeta/kocteau/commit/78194d1fb95122d571f9584293a8636256e7741f))


### Refactors

* **auth:** default login and onboarding to canonical root Feed ([605a76f](https://github.com/francozeta/kocteau/commit/605a76fa571230bfc35024669b4df6c7d3b70fca))
* **feed:** preserve composer and onboarding redirects at root ([5aff977](https://github.com/francozeta/kocteau/commit/5aff9770428cd87eefed3a4eb759426d00417663))
* **nav:** route Feed and Search return through authenticated root ([40e5528](https://github.com/francozeta/kocteau/commit/40e552868c637c76e18956f1d96a0438a6224328))
* **web:** integrate Craft-inspired mobile bottom bar ([0a2701e](https://github.com/francozeta/kocteau/commit/0a2701e67912cebac05dbed8d9da832f70046f30))
* **web:** restore floating Search filters and emphasize input ([9f65fd5](https://github.com/francozeta/kocteau/commit/9f65fd503b21e9179e79a74123f37046167b7c0f))


### Tests

* **auth:** expect canonical root in pending review login redirect ([b1e39f5](https://github.com/francozeta/kocteau/commit/b1e39f5cebf7e7e56d85d94c9fd1f3b3f3bef6a1))
* **load:** distinguish normal cache refresh from degraded reads ([6635577](https://github.com/francozeta/kocteau/commit/66355776f7c1fea501a486c5586b7cbf0b4ff1cb))
* **perf:** measure first-byte and response timing on public routes ([#276](https://github.com/francozeta/kocteau/issues/276)) ([191ec83](https://github.com/francozeta/kocteau/commit/191ec83afea8e2b4bc9820693d3a4ab1eb15f219))
* restore Deezer public contract coverage ([c2e20a0](https://github.com/francozeta/kocteau/commit/c2e20a0e194b3bc72b5c0b16dea52342e3e86556))
* **search:** await refresh completion and record cold-read limits ([7742d66](https://github.com/francozeta/kocteau/commit/7742d66551e3cf8321fd11a19212a05e72b05680))
* **search:** require healthy readiness in native comparisons ([ffc8e5a](https://github.com/francozeta/kocteau/commit/ffc8e5ab10a8d9e65ad303c0ff4bef6cd3d2c5da))
* **security:** add bounded public smoke and traffic baseline ([#275](https://github.com/francozeta/kocteau/issues/275)) ([a0e2b5a](https://github.com/francozeta/kocteau/commit/a0e2b5afd8a0992630d5b51bb686799e77ed84fd))
* **tracing:** harden isolated transport verification ([a63e8a7](https://github.com/francozeta/kocteau/commit/a63e8a7e039916bf2278d61ca8a6b4e3a11c95e6))

## [0.3.15](https://github.com/francozeta/kocteau/compare/v0.3.14...v0.3.15) (2026-09-21)


### Features

* **search:** add contextual canvas actions ([#200](https://github.com/francozeta/kocteau/issues/200)) ([8e95f4a](https://github.com/francozeta/kocteau/commit/8e95f4ae55e25b054852cae10bda02da70262d1d))
* **settings:** add contextual settings shell ([#194](https://github.com/francozeta/kocteau/issues/194)) ([c8716ed](https://github.com/francozeta/kocteau/commit/c8716ed6bc4f2a6739a95dfc21533fd3cd677384))
* **settings:** reuse feed shell navigation ([#196](https://github.com/francozeta/kocteau/issues/196)) ([a025701](https://github.com/francozeta/kocteau/commit/a02570129174355a7dfba9df44c673d35aa3a9e5))


### Performance

* **discovery:** split progressive recommendation lanes ([#191](https://github.com/francozeta/kocteau/issues/191)) ([44e82a9](https://github.com/francozeta/kocteau/commit/44e82a9780420e9b745b1cb2d67c3b7db1fe62b7))
* **search:** cancel stale work and preserve discovery lanes ([#193](https://github.com/francozeta/kocteau/issues/193)) ([740d5a1](https://github.com/francozeta/kocteau/commit/740d5a14c438cdd6d138f8aec73b62afce9d383a))


### Documentation

* **repo:** define project continuity ([#198](https://github.com/francozeta/kocteau/issues/198)) ([0037d42](https://github.com/francozeta/kocteau/commit/0037d4274ebc29c5c57c9801ef4a883188ec6538))
* **web:** draft public changelog for v0.3.14 ([#190](https://github.com/francozeta/kocteau/issues/190)) ([970b54a](https://github.com/francozeta/kocteau/commit/970b54aad69c5a63adf4c65df5a32ea3758158af))

## [0.3.14](https://github.com/francozeta/kocteau/compare/v0.3.13...v0.3.14) (2026-08-24)


### Bug Fixes

* **seo:** consolidate canonical domain and indexing ([2a9b775](https://github.com/francozeta/kocteau/commit/2a9b775304d1e90ba29d63bfa70b44b9a14cd589))


### Performance

* **core:** optimize Next.js shell and loading ([868eda7](https://github.com/francozeta/kocteau/commit/868eda75ad46c3d98fa57464ae763053e0832f57))
* **web:** reduce RSC payload and stream track discovery ([#186](https://github.com/francozeta/kocteau/issues/186)) ([88201a1](https://github.com/francozeta/kocteau/commit/88201a171beb382b3ea4f0e040ab07ac3b75caaa))


### Documentation

* **web:** draft public changelog for v0.3.13 ([#184](https://github.com/francozeta/kocteau/issues/184)) ([2c9801d](https://github.com/francozeta/kocteau/commit/2c9801d0ca50722fb0b0dae30eda843b778696d9))


### Refactors

* **core:** reduce discovery and preview surfaces ([#187](https://github.com/francozeta/kocteau/issues/187)) ([2b5034a](https://github.com/francozeta/kocteau/commit/2b5034aa80351a7fcc0a4091b947f1620f297178))

## [0.3.13](https://github.com/francozeta/kocteau/compare/v0.3.12...v0.3.13) (2026-08-18)


### Features

* settings-public-discovery ([9315468](https://github.com/francozeta/kocteau/commit/9315468eb46bf54c269e49e583e8f2d8b632629f))


### Bug Fixes

* **dev:** complete pnpm 11 migration ([785ab10](https://github.com/francozeta/kocteau/commit/785ab107a97155e9fd0895ddd85cde8d7929aba3))
* **dev:** complete pnpm 11 migration ([#178](https://github.com/francozeta/kocteau/issues/178)) ([7b2df92](https://github.com/francozeta/kocteau/commit/7b2df92775017f5b0fc94300a6e8a0795c3aa5a1))
* **settings:** refine routed profile editor ([2f8aecc](https://github.com/francozeta/kocteau/commit/2f8aecc74ee3902a208731029ebd64ed8b3bc3f8))


### Documentation

* add discovery signal payload examples ([#180](https://github.com/francozeta/kocteau/issues/180)) ([4671c60](https://github.com/francozeta/kocteau/commit/4671c6042dc11740f32413bc02032a3532c5f2f6))
* **web:** draft public changelog for v0.3.12 ([#175](https://github.com/francozeta/kocteau/issues/175)) ([cdd9324](https://github.com/francozeta/kocteau/commit/cdd9324e917cdc2dc5417a0d8738184e9265c0ef))


### Refactors

* **ui:** refine review actions and app shell ([1dfdbc5](https://github.com/francozeta/kocteau/commit/1dfdbc5ce6db8f66bf12ecc4d0a1094dcc6ddd31))

## [0.3.12](https://github.com/francozeta/kocteau/compare/v0.3.11...v0.3.12) (2026-08-11)


### Features

* **curators:** add editorial application program ([844f90e](https://github.com/francozeta/kocteau/commit/844f90e623726e3773f97c4b6f7576ddb24cde4a))
* **curators:** add editorial application program ([e738a55](https://github.com/francozeta/kocteau/commit/e738a5578f586b3ab02a43b031a5b97198dd356f))
* **search:** add mobile search dock and controls in mobile bottom bar ([926705a](https://github.com/francozeta/kocteau/commit/926705aa6aa1fc104171be2a0cca0c711568b1b2))
* **search:** refine immersive discovery routes ([39248c9](https://github.com/francozeta/kocteau/commit/39248c9372a4ab712562d5054f1f212863aedbc0))
* **search:** refine immersive discovery routes ([6d492ed](https://github.com/francozeta/kocteau/commit/6d492ed8486f224524088e43ac20205ce72e9fe3))
* **ui:** update search and library icons ([115b7a5](https://github.com/francozeta/kocteau/commit/115b7a5a83a49a5d282704fb5ebb7c014fb1d793))
* **web:** refine navigation and library icon system ([f577690](https://github.com/francozeta/kocteau/commit/f5776908e5da1c17c281039e3e9cc039441d02cf))


### Bug Fixes

* **proxy:** update cookie handling in proxy response ([45676ce](https://github.com/francozeta/kocteau/commit/45676ce77e24ec88a0c1da858085b4fb0efe8547))
* **search:** align discovery action docks ([#173](https://github.com/francozeta/kocteau/issues/173)) ([7a7966a](https://github.com/francozeta/kocteau/commit/7a7966a793a54d95328f63c07ca749f140b146ae))
* **search:** use solid desktop action surface ([#174](https://github.com/francozeta/kocteau/issues/174)) ([f417a96](https://github.com/francozeta/kocteau/commit/f417a966f68309fdf9a25932094e3febb435f6be))
* **ui:** refine search and feed layout ([dbac9c8](https://github.com/francozeta/kocteau/commit/dbac9c8f082fe9dd0ce986299985c39bea8edef9))
* **ui:** refine search and feed layout ([ed46da4](https://github.com/francozeta/kocteau/commit/ed46da4c1a3c63a574e904bb400b64bdb87932db))


### Performance

* **web:** reduce development workspace overhead ([72376df](https://github.com/francozeta/kocteau/commit/72376df7a9a5fc77873894ed0eccf882c2f3230c))
* **web:** reduce development workspace overhead ([d5df906](https://github.com/francozeta/kocteau/commit/d5df906cb6b17dd94ce9ccd09564df6b340fb34f))


### Documentation

* **web:** draft public changelog for v0.3.11 ([1a5621d](https://github.com/francozeta/kocteau/commit/1a5621d3d310ec9c329500ffee5a441450fcd148))
* **web:** draft public changelog for v0.3.11 ([08b42d7](https://github.com/francozeta/kocteau/commit/08b42d703f0c1965e9a2be80978e81119f3751a9))

## [0.3.11](https://github.com/francozeta/kocteau/compare/v0.3.10...v0.3.11) (2026-08-04)


### Features

* **profile:** add seeded dither avatars ([542ed02](https://github.com/francozeta/kocteau/commit/542ed02b9232bba0bf8bc4aa2c0f5384c3c88d64))


### Bug Fixes

* **profile:** remove initials from dither avatars ([1b27b53](https://github.com/francozeta/kocteau/commit/1b27b5347d2a77f5f284bd509c811e551f5881fe))


### Documentation

* **web:** draft public changelog for v0.3.10 ([f2c543b](https://github.com/francozeta/kocteau/commit/f2c543bd36a8770db8031baeb8310244d0823d12))
* **web:** draft public changelog for v0.3.10 ([405dfe5](https://github.com/francozeta/kocteau/commit/405dfe58cbe01e2095d3737bb45e4f141aebd376))


### Refactors

* **profile:** remove preset disc avatars ([eb00cf4](https://github.com/francozeta/kocteau/commit/eb00cf48c8ec7e417120f55d7e1626232af8046a))

## [0.3.10](https://github.com/francozeta/kocteau/compare/v0.3.9...v0.3.10) (2026-08-01)


### Features

* **search:** connect discovery to reviews ([b2a8e4b](https://github.com/francozeta/kocteau/commit/b2a8e4b9305e43437f31355496d0c8fc1c0e9b78))
* **search:** connect discovery to reviews ([15043e6](https://github.com/francozeta/kocteau/commit/15043e67cbfc59708b1fb4e3a8880a34ab906842))
* **search:** launch routed 3d discovery ([e516d77](https://github.com/francozeta/kocteau/commit/e516d777a8a76fd9a94c8ea08f8f0c2123faf43f))
* **search:** launch routed 3D discovery ([d8ff296](https://github.com/francozeta/kocteau/commit/d8ff296bac5acc634dcfe6bd5cfccc69fd1322b5))
* **web:** make search the discovery core ([e551430](https://github.com/francozeta/kocteau/commit/e5514300d74bd73498c8a75a86d06a252c88329d))


### Documentation

* **web:** draft public changelog for v0.3.9 ([#154](https://github.com/francozeta/kocteau/issues/154)) ([5a4b3ef](https://github.com/francozeta/kocteau/commit/5a4b3ef226027a443b0cd3694ab1afef70e3bf1f))

## [0.3.9](https://github.com/francozeta/kocteau/compare/v0.3.8...v0.3.9) (2026-07-28)


### Features

* add structured data for home page to enhance SEO ([66ed9d0](https://github.com/francozeta/kocteau/commit/66ed9d02647d6aa97974ca06b50db53eac66629b))
* **discover:** introduce editorial listening routes ([3b2fc9f](https://github.com/francozeta/kocteau/commit/3b2fc9fd6af73aa9981e04e08a2c28435431cf3d))
* **discover:** simplify search and editorial browse ([#148](https://github.com/francozeta/kocteau/issues/148)) ([561cd10](https://github.com/francozeta/kocteau/commit/561cd1035c18ac89094bc97964d61a65800752d2))
* **eve:** add curation copilot agent ([5a1f3bc](https://github.com/francozeta/kocteau/commit/5a1f3bc86cd01fb40b63488914e45176a2f9f24c))
* **eve:** add curation copilot agent ([a7df4bd](https://github.com/francozeta/kocteau/commit/a7df4bd14cdaf0a0c2d8e5a25e3c6a257ba3d4f8))
* **guest-home:** add GuestDitheredMark component and integrate into guest home layout ([52fcb49](https://github.com/francozeta/kocteau/commit/52fcb49b5e68b7466ba01cba5a6f7ff76590b2fd))
* **home:** integrate new fonts and update typography styles across components ([631ed9c](https://github.com/francozeta/kocteau/commit/631ed9c7500ca862bec83d6c4e76b305473fa34e))
* **home:** launch editorial guest experience ([#135](https://github.com/francozeta/kocteau/issues/135)) ([cd54e7d](https://github.com/francozeta/kocteau/commit/cd54e7da6a0b11b1a08fc3f83653f9449ec91efe))
* implement GuestProductPreview component to showcase starter tracks and reviews for guests ([66ed9d0](https://github.com/francozeta/kocteau/commit/66ed9d02647d6aa97974ca06b50db53eac66629b))
* **search:** surface enriched music catalog ([#153](https://github.com/francozeta/kocteau/issues/153)) ([d67cedd](https://github.com/francozeta/kocteau/commit/d67ceddecfd775272a84d7ecd710b8bd6d2b8f28))
* **shell:** prioritize editorial discovery ([5d44e68](https://github.com/francozeta/kocteau/commit/5d44e68bf557105b045c6cd914341b3aff841593))
* **sound:** implement sound management system with custom hooks and audio playback ([f912625](https://github.com/francozeta/kocteau/commit/f912625ad9e772e0bbd59cc90ef9431b3a4dfe0f))
* **starter:** add Eve curation suggestions ([837b574](https://github.com/francozeta/kocteau/commit/837b5742f83783ce8256489c3d55e81acaee0bb9))
* **starter:** add Eve curation suggestions ([abb5f2e](https://github.com/francozeta/kocteau/commit/abb5f2e360ad98c908cbb6ed8965a41e5337c18f))
* **ui:** refine editorial visual system ([59739c4](https://github.com/francozeta/kocteau/commit/59739c4886efd602cccd458d9bcc13c2c64f3e88))
* **web:** add public atlas tag pages ([79ff9f5](https://github.com/francozeta/kocteau/commit/79ff9f52da19d8bf47e23d1f01ce13b8c8f5337c))
* **web:** add public atlas tag pages ([0e6bf2b](https://github.com/francozeta/kocteau/commit/0e6bf2b80c5b2c47bc605c8182d1d2a6cee5a858))
* **web:** polish starter curation drawer ([8f9200f](https://github.com/francozeta/kocteau/commit/8f9200f96c66c45a284460f5a797813fc33a8d4c))
* **web:** polish starter curation drawer ([f0612b6](https://github.com/francozeta/kocteau/commit/f0612b6c703eb0cf74e8a9c17189567fceff589f))
* **web:** polish starter studio command bar ([08d5935](https://github.com/francozeta/kocteau/commit/08d593574c74b3fe086ec8d5d30b7e704958a1a2))
* **web:** polish starter studio curation UI ([b9567af](https://github.com/francozeta/kocteau/commit/b9567af4a13dcc49aa69dd1689d767adfd3b2dc4))
* **web:** redesign guest home page with new footer, testimonials, and stagger animations ([069f6bb](https://github.com/francozeta/kocteau/commit/069f6bb04720dcb3adb8bfc481f6cd1959c42aea))
* **web:** redesign starter studio workspace ([c8f535e](https://github.com/francozeta/kocteau/commit/c8f535ed7e0b0df0cd75aed7d18fb5f24ae8d020))
* **web:** redesign starter studio workspace ([a110998](https://github.com/francozeta/kocteau/commit/a110998a83f73392b61790a727c8f621f0faf749))


### Bug Fixes

* **audio:** declare stop-on-unmount option ([ab4b29d](https://github.com/francozeta/kocteau/commit/ab4b29d0d4edb4ad70c3af687d810b8603ee851b))
* **catalog:** harden musicbrainz enrichment ([#152](https://github.com/francozeta/kocteau/issues/152)) ([bcf6457](https://github.com/francozeta/kocteau/commit/bcf64575339dba3a722a7b8c6271052310a3e521))
* **config:** add turbopack configuration with path resolution ([4830283](https://github.com/francozeta/kocteau/commit/4830283cea2d21577a51cca4cb2c98416307cb48))
* enhance AppShell layout responsiveness and sidebar visibility based on user authentication ([66ed9d0](https://github.com/francozeta/kocteau/commit/66ed9d02647d6aa97974ca06b50db53eac66629b))
* **guest-home:** replace SiOpenai icon with RiOpenaiFill in askKocteauLinks ([45113f0](https://github.com/francozeta/kocteau/commit/45113f0a4b00bd904dd520e83c85e11e0cfadbaf))
* **performance:** contain Deezer resolver traffic ([8d80cc0](https://github.com/francozeta/kocteau/commit/8d80cc0bdc2f7ff588a63899e7dbc805f49311bf))
* **release:** sync web workspace version ([a50b016](https://github.com/francozeta/kocteau/commit/a50b016fc4e6d8e37bfe7db6ba5d30cc4c283b68))
* **routes:** resolve public short ids reliably ([baa5fbb](https://github.com/francozeta/kocteau/commit/baa5fbb4551b91b71567d66801e423162b5bb6b2))
* **testimonials:** remove emojis from testimonial quotes for consistency ([edf6445](https://github.com/francozeta/kocteau/commit/edf644525860b988f18bba7fd5b8270c2e428859))
* update SpotlightLogo component for better visual effects and interaction ([66ed9d0](https://github.com/francozeta/kocteau/commit/66ed9d02647d6aa97974ca06b50db53eac66629b))
* **web:** anchor starter signal comboboxes ([345166b](https://github.com/francozeta/kocteau/commit/345166b136147b1798fa1923a400bf158dfd3467))
* **web:** refine starter studio curation ui ([3a10104](https://github.com/francozeta/kocteau/commit/3a10104e3f817841462e9ff619d76482f8a19d66))
* **web:** restore starter studio build ([2d71c89](https://github.com/francozeta/kocteau/commit/2d71c89bdcc5958781af97457c172977bd4bab83))
* **web:** restore starter studio build ([f289d27](https://github.com/francozeta/kocteau/commit/f289d27b2f163591d7127fa0c1aac21192374008))
* **web:** restore starter studio build ([2b69897](https://github.com/francozeta/kocteau/commit/2b69897a0e2e4349061c33b5d89a1211f4f1e75a))
* **web:** simplify starter curation drawer ([ebc3e5f](https://github.com/francozeta/kocteau/commit/ebc3e5f9b6a22ec101145ebda703e59e868bdba6))
* **web:** speed up starter signal selection ([cc3dfb7](https://github.com/francozeta/kocteau/commit/cc3dfb731daed7565f9ace0d3c0abcae6cdf47b3))


### Performance

* **auth:** validate proxy sessions with JWT claims ([d1198be](https://github.com/francozeta/kocteau/commit/d1198be3653e69dbd0feae55587c179051f7ae15))
* **db:** bound recommendation candidate scoring ([2ffa020](https://github.com/francozeta/kocteau/commit/2ffa020f8682cb87a6541dcff28599a8c4be3926))
* **db:** bound recommendation candidate scoring ([85c181f](https://github.com/francozeta/kocteau/commit/85c181fdbd9e0a287d50bb7546ff939cf8f3e5ba))
* **db:** streamline rls and indexes ([de6db61](https://github.com/francozeta/kocteau/commit/de6db6159b1098f283f6aad632385b00c07cc5d3))
* **db:** streamline RLS and indexes ([cec26bb](https://github.com/francozeta/kocteau/commit/cec26bba1a5b229927b7a81d5736e582aba10f3e))
* **observability:** reduce production tracing overhead ([baa5211](https://github.com/francozeta/kocteau/commit/baa521100de9b3ad6461b9d8eb162ba426036f51))
* **observability:** reduce production tracing overhead ([566f44e](https://github.com/francozeta/kocteau/commit/566f44ee4c590bdec01e264dc67aa6e8afd877f2))
* **routing:** isolate public home from feed ([b894f52](https://github.com/francozeta/kocteau/commit/b894f52f60a1d6aa245c3b114629151084d15e05))
* **routing:** isolate public home from feed ([a5656ff](https://github.com/francozeta/kocteau/commit/a5656ff8a3c3d22ca5bdf3642e8c748d5983d1ef))
* **web:** reduce repeated feed and resolver requests ([f011f43](https://github.com/francozeta/kocteau/commit/f011f430342deccce96b2b6a7335ec48050690a6))
* **web:** reduce repeated feed and resolver requests ([84ed0b2](https://github.com/francozeta/kocteau/commit/84ed0b2bfe2cf3f5bdd83c7f444c46af90eb73ab))
* **web:** reduce runtime and guest payload ([#142](https://github.com/francozeta/kocteau/issues/142)) ([60b74b2](https://github.com/francozeta/kocteau/commit/60b74b2a6c0c6c7414acc39bae3b1dcd31d743b6))


### Documentation

* define knowledge layer and atlas direction ([a8b035c](https://github.com/francozeta/kocteau/commit/a8b035c2dda8ba3ba42eb83f0dca64b4fcc4a689))
* define knowledge layer and atlas direction ([4ecbd40](https://github.com/francozeta/kocteau/commit/4ecbd401b1d3662f411ca68f617dc546aeea6dd5))
* **web:** draft public changelog for v0.3.8 ([a0dd4e8](https://github.com/francozeta/kocteau/commit/a0dd4e859d8030c3da4eca58efde408468b0c349))
* **web:** draft public changelog for v0.3.8 ([99223b7](https://github.com/francozeta/kocteau/commit/99223b7b2ea342d41ab64985b182ed1a3bcfdfe6))


### Refactors

* **avatar:** remove unused functions and optimize unoptimized pr… ([059f536](https://github.com/francozeta/kocteau/commit/059f5364567f1fad4d5c8478c3097e46868de35b))
* **avatar:** remove unused functions and optimize unoptimized prop usage ([9d0cfd1](https://github.com/francozeta/kocteau/commit/9d0cfd16fb521a5fdada2d5ab608dd93a3187725))
* remove HomePage component and related logic; introduce GuestProductPreview component for guest users ([66ed9d0](https://github.com/francozeta/kocteau/commit/66ed9d02647d6aa97974ca06b50db53eac66629b))
* **web:** implement guest home page with featured reviews and recent activity ([a5c1db1](https://github.com/francozeta/kocteau/commit/a5c1db104f55e16ab9b9297207df1d99234a7711))


### Tests

* **web:** add load-readiness scenarios ([#146](https://github.com/francozeta/kocteau/issues/146)) ([455c90b](https://github.com/francozeta/kocteau/commit/455c90b748ec29aff4062565286950742eb92c8b))

## [0.3.8](https://github.com/francozeta/kocteau/compare/v0.3.7...v0.3.8) (2026-06-20)


### Features

* enhance NewReviewForm with starter track suggestions and improved search functionality ([9db4b31](https://github.com/francozeta/kocteau/commit/9db4b312ced54324c9a6baf46ca3d6631a3babce))
* **starter:** import Apple Music playlist sources ([423b1a1](https://github.com/francozeta/kocteau/commit/423b1a1c5b95bd4eafef0bb7cadd81c609d3e9a5))
* **starter:** import Apple Music playlist sources ([d4eb0ff](https://github.com/francozeta/kocteau/commit/d4eb0ffcbb3fefef33a8deebdf98ac8676cf8337))
* **starter:** rotate imported source picks ([a6b3090](https://github.com/francozeta/kocteau/commit/a6b3090b372c6184f8f36c2af497ba3932151145))
* **starter:** rotate imported source picks ([b908f37](https://github.com/francozeta/kocteau/commit/b908f37940f7b03752e2c87a8d31d3184b1e775c))
* **supabase:** add entity curation copilot workflow ([9d89ff9](https://github.com/francozeta/kocteau/commit/9d89ff97df93f9b096c8a783216b81a31bb6515b))
* **supabase:** add entity curation copilot workflow ([8cc2a85](https://github.com/francozeta/kocteau/commit/8cc2a85b70fafbc705ea8be0e73ccdce2f2b8e85))
* **web:** add library later signals ([a404a14](https://github.com/francozeta/kocteau/commit/a404a1412b0af6f03b48de1f6413a99b3840e342))
* **web:** add library later signals ([e4ef203](https://github.com/francozeta/kocteau/commit/e4ef203c648d9adf46279a3477d99142f152c824))
* **web:** refine sidebar primary actions ([6bccb12](https://github.com/francozeta/kocteau/commit/6bccb12d39c978c318afe2a5d70455a44ad38945))
* **web:** refine sidebar primary actions ([f2d0863](https://github.com/francozeta/kocteau/commit/f2d0863a725446c273cdcbe0774e67b8eeaaf753))
* **web:** tune track recommendations ([36a0112](https://github.com/francozeta/kocteau/commit/36a011272fc2935bb3862659fa8ee436e494b3d3))
* **web:** tune track recommendations ([42f26e6](https://github.com/francozeta/kocteau/commit/42f26e6fb97812dd8f09b90763a39753ad61e583))
* **web:** use verified profile badge icon ([9943337](https://github.com/francozeta/kocteau/commit/99433370034075194ed38604d464426f19721d37))


### Bug Fixes

* **supabase:** feature imported starter tracks ([4fb7582](https://github.com/francozeta/kocteau/commit/4fb7582e6b38409006e897b9996a36b5a5597407))
* **supabase:** recreate library state rpc ([ecb5bb6](https://github.com/francozeta/kocteau/commit/ecb5bb6584a722f3ad653847ac1ea0d3769c41a7))
* **web:** align track recommendation carousel ([d6f29d3](https://github.com/francozeta/kocteau/commit/d6f29d384d8cd8622179ef653c515b4ebe73f8ff))
* **web:** reduce external cover image usage ([2c4f210](https://github.com/francozeta/kocteau/commit/2c4f2105df07c71cc808eecba8ce59cb64de48fa))
* **web:** reduce external cover image usage ([1a2f943](https://github.com/francozeta/kocteau/commit/1a2f943f28360802d306871184b9b99ff314aee9))
* **web:** simplify track library signal ([80e24a7](https://github.com/francozeta/kocteau/commit/80e24a78bf8d862f071226da9cd3e9e26d2e2ac0))


### Documentation

* **web:** draft public changelog for v0.3.7 ([650b445](https://github.com/francozeta/kocteau/commit/650b445ab6cdf328864be138036e4cf83b4b4209))
* **web:** draft public changelog for v0.3.7 ([ff49fbf](https://github.com/francozeta/kocteau/commit/ff49fbf45e5c5aea6ddd0af53ba09c125b34e34c))

## [0.3.7](https://github.com/francozeta/kocteau/compare/v0.3.6...v0.3.7) (2026-06-09)


### Features

* **web:** add canonical short music urls ([361fa1b](https://github.com/francozeta/kocteau/commit/361fa1b5a56f9105eac8b8699e7fdf88d479c09d))
* **web:** add canonical short music urls ([a048674](https://github.com/francozeta/kocteau/commit/a048674a3370b5c943def7138822e1b225218d9c))
* **web:** polish onboarding core experience ([623feca](https://github.com/francozeta/kocteau/commit/623feca829b2bc5539450b95691e5599ff36681c))
* **web:** polish onboarding core experience ([9b5fcab](https://github.com/francozeta/kocteau/commit/9b5fcab775a5717f902499fd8501da448b42bfd7))
* **web:** refine editorial review cards ([24d0f3f](https://github.com/francozeta/kocteau/commit/24d0f3fb9cf6561d383f78f3f22e0f52976b25a5))
* **web:** refine editorial review cards ([746f72b](https://github.com/francozeta/kocteau/commit/746f72b069597d73055b8c966bc6f6556adcbee4))


### Bug Fixes

* **web:** align notifications empty copy ([4b30d78](https://github.com/francozeta/kocteau/commit/4b30d7898cc84da3cfd7513cbfbcd5fa64686ada))
* **web:** harden canonical url contract ([54e0695](https://github.com/francozeta/kocteau/commit/54e0695b2cfdcee241c006d679a96a427f6c2e43))
* **web:** polish empty states across sparse surfaces ([913138c](https://github.com/francozeta/kocteau/commit/913138cac4c432d4e916d9f502bd31dbb5afa0f7))
* **web:** preserve legacy short url redirects ([6459dfb](https://github.com/francozeta/kocteau/commit/6459dfb3d54bf768f5e78c1da416a24eaa85aad6))
* **web:** reuse resolved review route data ([20722b6](https://github.com/francozeta/kocteau/commit/20722b6c4a8777dd5b3eb8681d268fcb92fe4d77))


### Documentation

* add production app preview to readme ([4f79985](https://github.com/francozeta/kocteau/commit/4f79985a568e0be7ba42c250810ef7d028314d6d))
* link backlog issues ([e79f85e](https://github.com/francozeta/kocteau/commit/e79f85e3b53c8b0b01adc6fac63a181902eb5bc1))
* refresh readme contributor entry ([926bf25](https://github.com/francozeta/kocteau/commit/926bf2501e20bbed8db5aa97b7c3e1d5c992bec5))
* **web:** draft public changelog for v0.3.6 ([43cb25d](https://github.com/francozeta/kocteau/commit/43cb25d2258650cda8439dfcd9fe08c44ad25655))
* **web:** draft public changelog for v0.3.6 ([0ce3850](https://github.com/francozeta/kocteau/commit/0ce3850e7497ab3f574bc0bf69e05d82410803e7))

## [0.3.6](https://github.com/francozeta/kocteau/compare/v0.3.5...v0.3.6) (2026-06-04)


### Features

* **repo:** add assisted starter curation workflow ([b1ce7ba](https://github.com/francozeta/kocteau/commit/b1ce7bab592047dfc6727a74e0736c055c0b5e84))
* **repo:** add starter curation draft packets ([f63550d](https://github.com/francozeta/kocteau/commit/f63550d5fa5ab7b99e9d586323157045dfa59d98))
* **repo:** add starter curation readiness audit ([63cb819](https://github.com/francozeta/kocteau/commit/63cb819db06a73648f3ce6f0cc91a1c3996c4298))
* **repo:** generate starter curation apply sql ([fa95a92](https://github.com/francozeta/kocteau/commit/fa95a9273a76a150f40d364aa7de4efcbb2a2ed5))
* **web:** add inline review replies ([9fecb82](https://github.com/francozeta/kocteau/commit/9fecb826ae952878b12c3f58501385a4ce20ba47))
* **web:** add Kocteau-first track search ([50d7624](https://github.com/francozeta/kocteau/commit/50d76244a895b23a00b042622cc04d1444a4cf2e))
* **web:** add Kocteau-first track search ([117de59](https://github.com/francozeta/kocteau/commit/117de59cbf7657b344dd69130d534a73ff6fa5da))
* **web:** add toast preview system ([d3f2ac7](https://github.com/francozeta/kocteau/commit/d3f2ac763f515d18e39f74d3f9df4e97ec7dabe2))
* **web:** add toast preview system ([4cf2167](https://github.com/francozeta/kocteau/commit/4cf2167f9aa0b8abd203073cc8cc8bd30d011a52))
* **web:** add visible track recommendations ([ef2efab](https://github.com/francozeta/kocteau/commit/ef2efab787601ef179c1cb6ffd07a95047352f57))
* **web:** add visible track recommendations ([6cab2c6](https://github.com/francozeta/kocteau/commit/6cab2c63ca5f5fcb13e698c4294baa172f8039e4))
* **web:** animate reply composer shape ([f833dfe](https://github.com/francozeta/kocteau/commit/f833dfe61f7b6101e2dde22544e623bcc3d1d762))
* **web:** focus review reply composer ([a238128](https://github.com/francozeta/kocteau/commit/a23812851b8557c7650cb66c55483670b71c9752))
* **web:** improve review card routing ([f17ba94](https://github.com/francozeta/kocteau/commit/f17ba94b5252b733753aec76a7a5f65a315a6ab3))
* **web:** improve review detail interactions ([b75b03e](https://github.com/francozeta/kocteau/commit/b75b03e3a2484ecc8630bef41263f58a7e589012))
* **web:** improve starter signals and rail variety ([9b1d289](https://github.com/francozeta/kocteau/commit/9b1d28974062da21596970103d97c1ec285e7482))
* **web:** polish taste controls and profile surfaces ([7a057c1](https://github.com/francozeta/kocteau/commit/7a057c1029035fa80b54848f5756874d5c6fcaea))
* **web:** polish taste controls and profile surfaces ([3c5b759](https://github.com/francozeta/kocteau/commit/3c5b759e0deb71588f599c8c08f494758f716353))
* **web:** refine comments drawer ([5ee614a](https://github.com/francozeta/kocteau/commit/5ee614a54edf68baacbc52e0b17012e820e40516))
* **web:** relax starter signals and vary rail picks ([6cdd2a7](https://github.com/francozeta/kocteau/commit/6cdd2a7f61fc52a4b0f7d1bd33c386ac3ebaa7e3))


### Bug Fixes

* **repo:** validate starter curation tag kinds ([e3115e9](https://github.com/francozeta/kocteau/commit/e3115e955432077757e4c233899c2f9da84baceb))
* **web:** align track recommendation carousel ([7dcb75e](https://github.com/francozeta/kocteau/commit/7dcb75e1b3e75650a0ee4caeb64200ef12445200))
* **web:** bridge desktop scroll dead zones ([a823b9e](https://github.com/francozeta/kocteau/commit/a823b9e184d00fd8346b74a6cf55feb19c7253e2))
* **web:** bridge desktop scroll dead zones ([0c8aaac](https://github.com/francozeta/kocteau/commit/0c8aaacddb55911d63250c60a4caee3402139cc4))
* **web:** close audit maintenance gaps ([6662dc0](https://github.com/francozeta/kocteau/commit/6662dc005312eceb4477521c7c7ee01f7acd4a05))
* **web:** close audit maintenance gaps ([6249e35](https://github.com/francozeta/kocteau/commit/6249e353ce75bf930137dafb309892e051a9f378))
* **web:** harden Deezer search resilience ([d544240](https://github.com/francozeta/kocteau/commit/d54424090b2b203dcb4a88cecf55b3b99032c84c))
* **web:** harden Deezer search resilience ([e40eff0](https://github.com/francozeta/kocteau/commit/e40eff0c0579d9f7aff984263c079a519b77bdac))
* **web:** harden search and desktop scrolling ([804839c](https://github.com/francozeta/kocteau/commit/804839c5326c26a293e8d1daa55413b44eb1fae4))
* **web:** harden search and desktop scrolling ([7484b8e](https://github.com/francozeta/kocteau/commit/7484b8eb29e6389f85ac2b3e2a05cf74c53c0854))
* **web:** tune toast placement and contrast ([3e9ac9b](https://github.com/francozeta/kocteau/commit/3e9ac9b9917ab39b627e27f9c83e41eafba8f474))
* **web:** tune toast placement and contrast ([cbdfac4](https://github.com/francozeta/kocteau/commit/cbdfac48598fde2bc6076ff236d1f63b827220d6))


### Documentation

* add taste atlas rfc ([cab9154](https://github.com/francozeta/kocteau/commit/cab9154f112501d6086c83dc779e9904795d56b1))
* add visible recommendation backlog ([7b82060](https://github.com/francozeta/kocteau/commit/7b820605352f0a9129bbee83b4ee107b03aeb289))
* expand visible recommendation backlog ([096f3bd](https://github.com/francozeta/kocteau/commit/096f3bdfc038c9945b3a6659a3402e0e21babf29))
* **web:** draft public changelog for v0.3.5 ([338dbc3](https://github.com/francozeta/kocteau/commit/338dbc31610f6858e6adf546099b6194aca3d8bb))
* **web:** draft public changelog for v0.3.5 ([e41526a](https://github.com/francozeta/kocteau/commit/e41526a192ab4e5f384875887634113033fcd650))

## [0.3.5](https://github.com/francozeta/kocteau/compare/v0.3.4...v0.3.5) (2026-06-03)


### Features

* **web:** add anti-mainstream starter candidates ([712cad4](https://github.com/francozeta/kocteau/commit/712cad46b577454ffc00bada720e6d427ee44b76))
* **web:** add anti-mainstream starter candidates ([de6e870](https://github.com/francozeta/kocteau/commit/de6e870d1a668013dc1951a149cd7985288ce8d7))
* **web:** add editorial candidate queue ([f633625](https://github.com/francozeta/kocteau/commit/f633625aa204f04a3bb4f69d2aa908c4f0816669))
* **web:** add editorial candidate queue ([d09c3f9](https://github.com/francozeta/kocteau/commit/d09c3f9356f9b5e185bd5fc0856f2ad999ff06d1))
* **web:** add mobile starter picks shelf ([071ce9b](https://github.com/francozeta/kocteau/commit/071ce9b15318bbad321cef8dc2f3bf61eee7364e))
* **web:** add mobile starter picks shelf ([90d66bc](https://github.com/francozeta/kocteau/commit/90d66bc93048dcd63166b8d9f018ba17fe570ede))
* **web:** polish starter studio workflow ([a3a2b6e](https://github.com/francozeta/kocteau/commit/a3a2b6eb9e2252fdd580097e6b1757abd25d0cec))
* **web:** polish starter studio workflow ([aacdb76](https://github.com/francozeta/kocteau/commit/aacdb76dce82d173c000349b8428db6178b41bba))
* **web:** show public starter picks ([6dfc531](https://github.com/francozeta/kocteau/commit/6dfc531ef96a6ce001cd6c519ca4f4be2f82afce))
* **web:** tune for you feed ranking ([49762d2](https://github.com/francozeta/kocteau/commit/49762d233bc9fe9704225f2d9d9fb0cbaca17409))
* **web:** tune for you feed ranking ([ec907bc](https://github.com/francozeta/kocteau/commit/ec907bc2dd138719ff983219b69804c8d1f665eb))


### Bug Fixes

* **web:** polish public starter UI ([b406cbd](https://github.com/francozeta/kocteau/commit/b406cbd892b41c9a72494d889490dde455a14259))


### Documentation

* add seo indexability backlog plan ([7f134c6](https://github.com/francozeta/kocteau/commit/7f134c635d2a5197ca5482bdb8d38f9e8cc00367))
* add seo indexability backlog plan ([5256b02](https://github.com/francozeta/kocteau/commit/5256b028d7fc2e4f1e41266a13d61359d9115c3f))
* prepare phase 5 feed tuning ([f3b05e9](https://github.com/francozeta/kocteau/commit/f3b05e9885b07d4f3d4659e573b6e86626cc9368))
* prepare phase 5 feed tuning ([3f32ec1](https://github.com/francozeta/kocteau/commit/3f32ec1c46d57796c005f68ef9900a3d830a1c64))
* **supabase:** document maintainer cloud workflow ([0e2060a](https://github.com/francozeta/kocteau/commit/0e2060a692ed3cfb02c32d7e54d40c5bc8faa009))
* **supabase:** document maintainer cloud workflow ([b0e5d25](https://github.com/francozeta/kocteau/commit/b0e5d25ff5a11f01baa47e1dcd1fa358730d64c6))
* **web:** draft public changelog for v0.3.4 ([a70442f](https://github.com/francozeta/kocteau/commit/a70442f6f7b988ee1870e5c292d071ea2a754519))
* **web:** draft public changelog for v0.3.4 ([bc4c3af](https://github.com/francozeta/kocteau/commit/bc4c3af45719fc0f455fa587822623bec23008ce))

## [0.3.4](https://github.com/francozeta/kocteau/compare/v0.3.3...v0.3.4) (2026-06-02)


### Features

* **web:** add recommendation health studio ([b4c371d](https://github.com/francozeta/kocteau/commit/b4c371d6a597ab5369f1ed545ffeacf0b862fa41))
* **web:** add recommendation health studio ([05f7ae6](https://github.com/francozeta/kocteau/commit/05f7ae6d57869529f9c293cd850d006d0685bc76))
* **web:** contextualize starter rail picks ([362d1fe](https://github.com/francozeta/kocteau/commit/362d1feee8f779186fddca74b69add59d8f853d4))
* **web:** contextualize starter rail picks ([b2169be](https://github.com/francozeta/kocteau/commit/b2169be618c326372a1fd9b82b2232b65bc54b26))
* **web:** implement analytics signal contract ([3babc05](https://github.com/francozeta/kocteau/commit/3babc05cf39567c35923b194b7e93dc4602347e1))
* **web:** implement analytics signal contract ([495f4b5](https://github.com/francozeta/kocteau/commit/495f4b538dbdee7cc1c88d837ce51f7a336f32ec))
* **web:** improve starter studio taxonomy ([a065e2a](https://github.com/francozeta/kocteau/commit/a065e2a6d7544ad3205df17d8448ce04c5c0b547))
* **web:** improve starter studio taxonomy ([dffb272](https://github.com/francozeta/kocteau/commit/dffb272cb6b666efdd92969babca2b50310967db))


### Documentation

* map discovery and contributor docs ([1b5b375](https://github.com/francozeta/kocteau/commit/1b5b3754c0c92e24d41233d65236084bd7b44b04))
* **web:** draft public changelog for v0.3.3 ([cc56b6f](https://github.com/francozeta/kocteau/commit/cc56b6ffc2aa0c073e3f4e8f78b8ed0def7f3f7c))
* **web:** draft public changelog for v0.3.3 ([5b275dc](https://github.com/francozeta/kocteau/commit/5b275dcb641a5e3ef01d41e3c5c553d23346b046))

## [0.3.3](https://github.com/francozeta/kocteau/compare/v0.3.2...v0.3.3) (2026-06-01)


### Bug Fixes

* **supabase:** stabilize local setup ([94ba3c7](https://github.com/francozeta/kocteau/commit/94ba3c7445f13daffb6148aac42c2027571f299f))
* **web:** satisfy stricter hooks lint ([0d8efc7](https://github.com/francozeta/kocteau/commit/0d8efc7f0d8dbdc6296b3a6f966e0ab77b570cbf))
* **web:** satisfy stricter hooks lint ([b9010fc](https://github.com/francozeta/kocteau/commit/b9010fc43065911341def6fbee01714ab55978c9))
* **web:** support signup OTP codes ([40abc6b](https://github.com/francozeta/kocteau/commit/40abc6b9c0d89d8bdee13c6771febd0092e75da2))
* **web:** support signup OTP codes ([4bac124](https://github.com/francozeta/kocteau/commit/4bac1243437e85d64d07f78c04aa3ebf43b75ab0))

## [0.3.2](https://github.com/francozeta/kocteau/compare/v0.3.1...v0.3.2) (2026-05-27)


### Features

* **web:** add block track carousels and icon aliases ([cd331e2](https://github.com/francozeta/kocteau/commit/cd331e2b644e17ed7e8ec576305dfb1b3091300d))
* **web:** add block track carousels and icon aliases ([429fe74](https://github.com/francozeta/kocteau/commit/429fe74592ec7ef16e3aedfe4e3066f4e83dded1))
* **web:** improve public review discoverability ([afb218a](https://github.com/francozeta/kocteau/commit/afb218afff2334bf51cdcf55495d472826157022))
* **web:** improve public review discoverability ([7857a78](https://github.com/francozeta/kocteau/commit/7857a78a04e2a6c4aec7e6994dd4066b79147469))
* **web:** polish auth backdrop and editorial rail ([ff9d282](https://github.com/francozeta/kocteau/commit/ff9d28265736bac59376c891126d07f62eb37239))
* **web:** polish auth backdrop and editorial rail ([f5a368c](https://github.com/francozeta/kocteau/commit/f5a368cd974276c9f3f1a6e15c2dbde2db1143f1))


### Bug Fixes

* **web:** refine track carousel controls ([af27eb7](https://github.com/francozeta/kocteau/commit/af27eb71a9ec71fdbd8c47319a88efc0f3c8e931))


### Documentation

* **web:** draft public changelog for v0.3.1 ([529c959](https://github.com/francozeta/kocteau/commit/529c959d80e76a4a0a2d985135f7a4a8471b8eb6))
* **web:** draft public changelog for v0.3.1 ([367e98d](https://github.com/francozeta/kocteau/commit/367e98d936992734b3ec68473ad333d0eb2c8fad))

## [0.3.1](https://github.com/francozeta/kocteau/compare/v0.3.0...v0.3.1) (2026-05-24)


### Features

* add v0 creator perks ([4ee3811](https://github.com/francozeta/kocteau/commit/4ee38116cefb5994491016b3b745cd69f72d6b7d))
* **web:** add brand og image ([266f960](https://github.com/francozeta/kocteau/commit/266f96091e51ca0af550224b492a8a6cae5df845))
* **web:** add help legal pages ([000878e](https://github.com/francozeta/kocteau/commit/000878ea481bce408c7e23116ceb51240197381e))
* **web:** add help legal pages ([767164c](https://github.com/francozeta/kocteau/commit/767164c52a8a217ec4435950966e41f14f850c8e))
* **web:** add help pages and public changelog automation ([a07dfc3](https://github.com/francozeta/kocteau/commit/a07dfc30f49db5e73d70da845952496b728a4124))
* **web:** add public changelog automation ([2fd1524](https://github.com/francozeta/kocteau/commit/2fd152480f74dd4d3223a8ab48b26b84acebee5a))
* **web:** add v0 creator perks ([cd2b44f](https://github.com/francozeta/kocteau/commit/cd2b44f89e5f2b67f6323f69176cd8e9a0613eb5))
* **web:** experiment with feed review prompt ([cf67bcc](https://github.com/francozeta/kocteau/commit/cf67bccfebe1c7965018b01ce0615d5b91227077))
* **web:** polish sidebar motion and icons ([459948f](https://github.com/francozeta/kocteau/commit/459948f5b2ab269279bb1e6611a63364cc255e87))
* **web:** polish sidebar navigation ([72cc5c9](https://github.com/francozeta/kocteau/commit/72cc5c9f1a0f29ee1c67db1bd8c61fd9af5e028a))
* **web:** preserve guest review drafts ([30e620f](https://github.com/francozeta/kocteau/commit/30e620f8fdba00a9a1085da573f2d472b8523d78))
* **web:** preserve guest review drafts ([d5b1f5b](https://github.com/francozeta/kocteau/commit/d5b1f5bcf7a509526553c0fae53d1bb819bac9a1))
* **web:** refine profile settings and main rail ([7eccce3](https://github.com/francozeta/kocteau/commit/7eccce3a72bf032eff00de662a9334405bc24137))
* **web:** refine profile settings and main rail ([28a2243](https://github.com/francozeta/kocteau/commit/28a22432581ff7a7be2e8efa42947d9d7145e363))


### Bug Fixes

* **ci:** quote public changelog workflow labels ([f4dc8d5](https://github.com/francozeta/kocteau/commit/f4dc8d597df18321b3f7f81918e3c8c592265991))
* **ci:** remove paid agent changelog prompt ([2302535](https://github.com/francozeta/kocteau/commit/2302535df35fd1dd30f92250d02659175b28fcbc))
* **web:** center sidebar review action ([9366c82](https://github.com/francozeta/kocteau/commit/9366c826a065f55974c2032008dabf4d75973a79))
* **web:** center sidebar review action ([8c393c8](https://github.com/francozeta/kocteau/commit/8c393c8596daffc2e6da67a830ec2866f47b8deb))
* **web:** hide guest feed tabs ([f63d570](https://github.com/francozeta/kocteau/commit/f63d570e93db8b037b69c7577346e3f40aa314a6))
* **web:** refine sidebar polish ([74ebf9f](https://github.com/francozeta/kocteau/commit/74ebf9f4c6108106498baf1f065c22928118e3fe))
* **web:** remove duplicate feed review launcher ([10ee71a](https://github.com/francozeta/kocteau/commit/10ee71a2f1067b9eb6786f9ce948d34b071cfbb2))
* **web:** round mobile review action ([dc2acff](https://github.com/francozeta/kocteau/commit/dc2acff83099545b244f6e9cdd6c8bec81510a21))
* **web:** simplify guest discovery ([325a3b4](https://github.com/francozeta/kocteau/commit/325a3b4983b388470577e980fc240ebb2ed77dce))

## [0.3.0](https://github.com/francozeta/kocteau/compare/v0.2.0...v0.3.0) (2026-05-18)


### Features

* **web:** add mobile header blur backdrop ([01011e3](https://github.com/francozeta/kocteau/commit/01011e3ec389f92a877533451034ed0cb6e203cf))
* **web:** adjust mobile liquid header height and backdrop styles ([1bb6dd7](https://github.com/francozeta/kocteau/commit/1bb6dd7e9468fdbc4dbdee758544a23e93960b36))
* **web:** align mobile bottom chrome ([3544daf](https://github.com/francozeta/kocteau/commit/3544dafcdd9806590ff0648bc957e183001a0717))
* **web:** constrain mobile header backdrop ([e02c9e1](https://github.com/francozeta/kocteau/commit/e02c9e1d04b0ca03bfd28a7f6ecc867109a065a3))
* **web:** experiment with mobile liquid chrome ([a6eb57a](https://github.com/francozeta/kocteau/commit/a6eb57a845cdd806cb3d97bb32163dc2abff8c85))
* **web:** make mobile header backdrop full bleed ([141bbef](https://github.com/francozeta/kocteau/commit/141bbefdb67d5fa3a433e2892ee9871250aab776))
* **web:** redesign onboarding and auth flows ([cbb3a37](https://github.com/francozeta/kocteau/commit/cbb3a378a51677ca1099a99a3fcd766a8c66d4ec))
* **web:** restyle mobile bottom bar ([c7f9b91](https://github.com/francozeta/kocteau/commit/c7f9b91988914d63f5ae2a8a918c70c0744ffa3c))
* **web:** soften mobile header backdrop ([e41c3a1](https://github.com/francozeta/kocteau/commit/e41c3a19e65ac981718811bb47d9c13c9761aeff))


### Bug Fixes

* **web:** polish editorial review and explore UI ([16e8565](https://github.com/francozeta/kocteau/commit/16e8565e231eddb2544dddfa16a1a066a9c61aa6))


### Performance

* **web:** optimize covers and switch analytics ([ecf9baa](https://github.com/francozeta/kocteau/commit/ecf9baaf299f9c24878512c6379c0d22e250fde5))

## [0.2.0](https://github.com/francozeta/kocteau/compare/v0.1.3...v0.2.0) (2026-05-05)


### Features

* add feed view tabs component and integrate with navigation ([90d78df](https://github.com/francozeta/kocteau/commit/90d78df701cdf45af0716fcfef95799fd99d43ab))
* Add loading skeleton components for feed and who-to-follow rail ([12d9b5b](https://github.com/francozeta/kocteau/commit/12d9b5b71ad359e99f7c62d09b59b155f1864f8d))
* Enhance image handling and loading skeletons across components with new variants and optimizations ([3b78cfb](https://github.com/francozeta/kocteau/commit/3b78cfbbaedb2514e6fc0db2fdabd23d646cb2a8))
* enhance UI components with improved animations, layout adjustments, and styling consistency ([95358a1](https://github.com/francozeta/kocteau/commit/95358a1a1f31c7fe8142fcf7114f147d0a17fbdd))
* establish Kocteau Agent Rules and enhance motion guidelines for UI components ([b6e1641](https://github.com/francozeta/kocteau/commit/b6e1641e727ad8258238b9ff58d96bf0f7636b3c))
* Implement loading skeletons for track and profile pages, and refactor loading components ([0f3b072](https://github.com/francozeta/kocteau/commit/0f3b07253abe74620263af42118bbcf42412552b))
* Refactor UI components for improved layout and styling consistency across saved reviews and follow suggestions ([e80f528](https://github.com/francozeta/kocteau/commit/e80f528678e56cfed1e350afe53018ffa0b41d76))
* update font usage and logo references across components for consistency ([aa5af3a](https://github.com/francozeta/kocteau/commit/aa5af3a152cbb0cc88991731098d82ffd57a621c))
* update trigger label in NewReviewDialog and adjust FeedViewTabs labels for clarity ([64adc78](https://github.com/francozeta/kocteau/commit/64adc787bf366832909d06defafd747cdf3dc8bd))


### Documentation

* add public contribution backlog ([efbdf00](https://github.com/francozeta/kocteau/commit/efbdf00779b8223413d68fff78cca52dd67568ca))
* add public maintainer automation design ([8268357](https://github.com/francozeta/kocteau/commit/826835749971effde9241458b06f88f4a4e9438e))
* document release automation permissions ([1bf1764](https://github.com/francozeta/kocteau/commit/1bf17640829a2b462572ff6cc118be136881d3a0))


### Continuous Integration

* provide public env placeholders for verify ([851d65a](https://github.com/francozeta/kocteau/commit/851d65a3e5c5e68da865f6f5e9a68c9c299bb487))

## [0.1.3](https://github.com/francozeta/kocteau/compare/v0.1.2...v0.1.3) (2026-04-20)

### Features

* add editorial starter studio ([8ff6675](https://github.com/francozeta/kocteau/commit/8ff66751e9fab0a27f88f6184366dfb44929a8cb))
* add lightweight feed analytics ([adf7250](https://github.com/francozeta/kocteau/commit/adf7250307295d4281d0036ffab6202c40fb3a5d))
* Enhance database schema and validation for starter tracks and external links ([0916ad2](https://github.com/francozeta/kocteau/commit/0916ad23d2151b64b4fd89b0fe7cf0d442864f3a))
* improve recommendation feed signals ([9096e0a](https://github.com/francozeta/kocteau/commit/9096e0a3dd613c3f580bde5cd8df70b186f66093))
* Update feed views and enhance review handling with new tag normalization ([df18000](https://github.com/francozeta/kocteau/commit/df18000596ec698f410f41cdc7273879b4d90a38))
* update README and documentation for current product features and operations ([fa4532b](https://github.com/francozeta/kocteau/commit/fa4532be083e73f5b54fd4d2c21da8420477adce))

## [0.1.1](https://github.com/francozeta/kocteau/compare/v0.1.0...v0.1.1) (2026-04-19)

### Features

* add 'For You' feed view, enhance recommendation logic, and update onboarding flow ([1de640b](https://github.com/francozeta/kocteau/commit/1de640b8167a37275ff2ed398cb71ec6e09942cf))
* add ProfileRecentReviewsSection component to display recent reviews in user profile ([ff4adcd](https://github.com/francozeta/kocteau/commit/ff4adcd0cf36461b6968be8398db711b932296d2))
* enhance mobile review dialogs with action state management and improved UI elements ([23b85bf](https://github.com/francozeta/kocteau/commit/23b85bf7d8634c6b96fa0af0a783a09efdcc04d1))
* enhance review management with cache synchronization and improved deletion handling ([7042c89](https://github.com/francozeta/kocteau/commit/7042c8993856c541d32a2009c81cc1a3dab48937))
* implement keyboard-aware drawer styles and enhance review dialog responsiveness ([3b9c430](https://github.com/francozeta/kocteau/commit/3b9c4304ba8100034c31eed6b121ce0d5cdb440d))
* implement OTP authentication flow for login and signup, update metadata descriptions, and enhance profile handling ([40b8334](https://github.com/francozeta/kocteau/commit/40b8334825289cf95b12c8c0058a5fb0e1e7f11a))
* implement post-auth callback handling and redirect logic, enhance OTP email template, and update proxy for auth callback ([c09e194](https://github.com/francozeta/kocteau/commit/c09e19467ac9ed57060e602398b36e92f0af9dab))
* implement unread notifications cache invalidation and improve query logic ([e7f6ac2](https://github.com/francozeta/kocteau/commit/e7f6ac2e1996fcb3f9d0285ccc0e932d2d123568))
* improve layout and accessibility in various components, enhance search functionality, and streamline notifications display ([f4768fc](https://github.com/francozeta/kocteau/commit/f4768fcc051b7897c7e7a06afe3591da6ce1912f))
* refactor notifications handling to remove Redis dependency, update rate limiting logic, and enhance OTP error messaging ([e9b288d](https://github.com/francozeta/kocteau/commit/e9b288d037a39a16e06c8a721a9eb0f2916eddbc))
* remove keyboard-aware drawer hook and update drawer styles for mobile responsiveness ([47dc89c](https://github.com/francozeta/kocteau/commit/47dc89cabb0c4b7044d22e16c4f6d0f12a5c3832))
* remove Supabase OTP email template file ([944072b](https://github.com/francozeta/kocteau/commit/944072b47404421e9142bae4e5f789495aa65952))
* update like functionality to ensure accurate like count and revalidation of tags ([4963a8b](https://github.com/francozeta/kocteau/commit/4963a8bb6a6d82e9a0085ced6a0e8faf50f8ca8a))

### Bug Fixes

* adjust drawer styles for mobile responsiveness and clean up unused code in review components ([6e211fe](https://github.com/francozeta/kocteau/commit/6e211fea84edcd006a1be5b3618b5848eff230e8))

## [0.1.0](https://github.com/francozeta/kocteau/compare/c73572ac01eb1ace4241de0316fe779c93a93ff7...v0.1.0) (2026-04-16)

### Features

* add NavOwnedReviews component for displaying owned reviews in the sidebar ([8ad8115](https://github.com/francozeta/kocteau/commit/8ad81150db0a3bdc8a19e03691e92ebd53515ec5))
* add Open Graph image generation for profiles and tracks, update metadata handling ([7a51e21](https://github.com/francozeta/kocteau/commit/7a51e21cd85ffc098c9585719317d36888e98295))
* add OpenGraph and Twitter image generation for tracks and profiles ([c3c3e46](https://github.com/francozeta/kocteau/commit/c3c3e46201fc17f866ab2ddf29974ed7ee312696))
* add robots and sitemap generation for improved SEO and metadata handling ([2ff4795](https://github.com/francozeta/kocteau/commit/2ff47956c524c628ca1f05dcf60b38ad00de2ccf))
* add showInteractionBar prop to FeedReviewCard and update metadata image handling ([fd0ca58](https://github.com/francozeta/kocteau/commit/fd0ca58da65dd2ab38d418c4138820b6948271cb))
* add SVG icons for navigation and branding ([c73572a](https://github.com/francozeta/kocteau/commit/c73572ac01eb1ace4241de0316fe779c93a93ff7))
* add WhoToFollowRail component and update feed queries to exclude active users ([26f223e](https://github.com/francozeta/kocteau/commit/26f223efb687734fca2f5c4c30176ad3edfaa09f))
* disable automatic refetching on mount, reconnect, and window focus for query in AppSidebar and SavedReviewsList components ([84303bb](https://github.com/francozeta/kocteau/commit/84303bb15141e0d4cb792f42a2e7940d4e5ea860))
* enhance avatar crop dialog with mobile support and improved UI components ([1bd7d4b](https://github.com/francozeta/kocteau/commit/1bd7d4b3cf390053985bfcd8cec93eea918c5102))
* enhance button component with improved styling and variant options ([8bf3509](https://github.com/francozeta/kocteau/commit/8bf3509d47ae1c0e4c086d8d7be442a93731cb0e))
* enhance image handling and optimize loading for user avatars and entity cover images ([0e8c7a0](https://github.com/francozeta/kocteau/commit/0e8c7a0189a03d68eb29cf3a92712c29ce0f4566))
* enhance layout and header components with improved responsiveness and new feedback functionality ([b526b39](https://github.com/francozeta/kocteau/commit/b526b39cb9071069a3e35b9f7dbe4d807e0a00b8))
* enhance NewReviewDialog with customizable trigger for search functionality ([e96804a](https://github.com/francozeta/kocteau/commit/e96804ac0775f6cf0a93a1c9625eee0431db891b))
* enhance profile and track page headers with share functionality and contextual updates ([2072311](https://github.com/francozeta/kocteau/commit/2072311ae633071ba4e558f9d41bcdfcb4988b63))
* enhance review dialogs with improved styling and cancel functionality ([dfc12c3](https://github.com/francozeta/kocteau/commit/dfc12c323d04fc247b9c96a3ad925eb2ae9761dd))
* enhance UI components and add global shortcuts for new review dialog ([5f9ded6](https://github.com/francozeta/kocteau/commit/5f9ded6c68429d505f24289e4b68208aaea73935))
* implement avatar upload with cropping and optimization ([115cf44](https://github.com/francozeta/kocteau/commit/115cf449dbe74b79b239593c9f1abc7eab2806e0))
* implement follow functionality with profile follow button and API integration ([f37e592](https://github.com/francozeta/kocteau/commit/f37e5924ee910df7ab3e6092b277a5d9e7d2b73d))
* implement following feed view and enhance feed querying logic ([aebbb86](https://github.com/francozeta/kocteau/commit/aebbb863aabfd5d4a162c89f226aa8a006fa1656))
* implement GuestHeader component for unauthenticated users and enhance avatar handling ([a5c320b](https://github.com/francozeta/kocteau/commit/a5c320ba3077d6e21fcadf6f2c18b4e3c164175d))
* implement Redis-backed rate limiting for various API endpoints ([f68cbff](https://github.com/francozeta/kocteau/commit/f68cbff36eb3e9980fb07c5bdb2e65c5b810eaf0))
* implement sidebar reviews API and enhance profile review state management ([43749e0](https://github.com/francozeta/kocteau/commit/43749e083e8914c5b89e8fc157eb171f1772b78f))
* implement structured data components and enhance SEO metadata across various pages ([c9c0797](https://github.com/francozeta/kocteau/commit/c9c0797fc3254898f8ac6c4ecad4463f128b3876))
* implement track page enhancements with new header context and UI components ([714a794](https://github.com/francozeta/kocteau/commit/714a7944d977e605054efb603afffc5a29506fa7))
* integrate EntityCoverImage component for consistent cover image handling across various pages ([798d27a](https://github.com/francozeta/kocteau/commit/798d27ac62041c41b06b130a81c5017e6679c52d))
* refactor avatar upload handling and introduce thumbnail generation ([f6d9bb3](https://github.com/francozeta/kocteau/commit/f6d9bb3e14b8dfd8b230d7368fd8c0a68e27fa86))
* refactor feed and track data fetching to use public bundles and viewer states ([5719832](https://github.com/francozeta/kocteau/commit/57198325c789ebe2cbf14e708c1f19824e3fa636))
* refactor review card components to use server-side versions and enhance bookmarking functionality ([a18de82](https://github.com/francozeta/kocteau/commit/a18de8216b835da4cfaa02d5721e0843307072c7))
* refactor user profile page to utilize ProfileHeroAvatar and remove ProfileReviewViewerStateHydrator ([1e5f72a](https://github.com/francozeta/kocteau/commit/1e5f72ae7c16f572d0b19604a833b4ce49147fa7))
* update branding to use new logo and enhance OpenGraph image handling ([4d0822b](https://github.com/francozeta/kocteau/commit/4d0822bcde8b4ab5ce96a774fcb98fd39341b45b))
* update drawer components to use DrawerBase and enhance profile settings dialog ([b8984c1](https://github.com/francozeta/kocteau/commit/b8984c1bf55da63af14b7a807deaf7130520bffd))

### Bug Fixes

* update shadcn dependency version to 4.1.2 in package.json and pnpm-lock.yaml ([93a7327](https://github.com/francozeta/kocteau/commit/93a7327a8f43f3445711d7be83d3ac8ddbae1053))
