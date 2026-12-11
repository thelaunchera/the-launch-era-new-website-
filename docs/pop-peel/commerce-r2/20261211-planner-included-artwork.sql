-- Candidate: install only after 2027.1 grant foundation. No grants/backfill or customer writes.
BEGIN;
CREATE TABLE public.pp_planner_included_artwork (
 edition text NOT NULL CHECK (edition IN ('everyday','wellness','creative','money')),
 version text NOT NULL CHECK (version='2027.1'),
 asset_id text NOT NULL CHECK (asset_id ~ '^planner-2027-(everyday|wellness|creative|money)-[0-9]{2}$'),
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 180),
 sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
 bytes integer NOT NULL CHECK (bytes BETWEEN 33 AND 1048576),
 PRIMARY KEY(edition,version,asset_id),
 UNIQUE(version,asset_id),
 CHECK(asset_id LIKE 'planner-2027-'||edition||'-%')
);
ALTER TABLE public.pp_planner_included_artwork ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_planner_included_artwork FROM PUBLIC,pp_worker,anon,authenticated;
INSERT INTO public.pp_planner_included_artwork(edition,version,asset_id,title,sha256,bytes)
SELECT edition,'2027.1',asset_id,title,sha256,bytes FROM (VALUES
('creative','planner-2027-creative-01','New Idea','f9fb1aceb66c6e92a1915a0c3c0ffdbb7b1c1130aba0592f30eeee89b7a397ac',53182),
('creative','planner-2027-creative-02','Vintage Camera','b2fdeaba30ab870992614278c9e5957864e99344d4a86c4797e7294b7ed16bd7',56961),
('creative','planner-2027-creative-03','Shoot Day','6e34dd466ebc4946580e2465a75765c269a16c6b49c3ba301bd6368e5cd1afa0',51495),
('creative','planner-2027-creative-04','Laptop and Coffee','ab93238e614d565e2917e6a1892435156a5bbde4195b49517190965d310ccb43',59011),
('creative','planner-2027-creative-05','Artist Palette','d90e542e70e2b4e9758ea85d830bf0ae830fc0bb4d3c7360f7eefaa577ce3292',41074),
('creative','planner-2027-creative-06','Edit','23cc566f9c40e307fdc570f43ae2274f473844f86d3adcf1598fd1f5304d6002',37395),
('creative','planner-2027-creative-07','Campaign','a01232f8af9635780383b43f209241f3b1082cd2fae041109b9ccfd75feaa768',62257),
('creative','planner-2027-creative-08','Hydrangea Bouquet','7bc9b745663fada5cb426d47fd22a860d0ba0d92241f79c0e1e5c45e6706d357',69386),
('creative','planner-2027-creative-09','Deadline','43a81af6e04d85ebc8e10b10d871e88adc4647ee3f8553ecf28f0082b3402a69',53359),
('creative','planner-2027-creative-10','Desk Calendar','951218cd3ce3786639691fa59e62a7e5110a683aa313d0495c1b7bf4f5d044ea',67493),
('creative','planner-2027-creative-11','Create','1344f07205ed0a5ecfa55606e0823143aef453dbd219ecc489bd41b370469af1',51869),
('creative','planner-2027-creative-12','Ribbon Pencil','3d1fc10d79ac6035b0465b7b4331ae6716849313ea37095427e69a16be843284',35092),
('creative','planner-2027-creative-13','Satin Bow','dbb17ba4eeb8f5a022f4566896900830d30acfe353a070f47a4a5d55a9870088',45370),
('creative','planner-2027-creative-14','Gold Sparkles','1d8653556150ad9f88b24256c1172dd8e3f53d85b11f5a0dd6ca668cb4ebbea3',12616),
('creative','planner-2027-creative-15','Lavender Flower','efb655fea8c1e0953b8f3f331bbb2121f242897a6965b5ee6071a02bbc98e63b',33175),
('creative','planner-2027-creative-16','Gingham Washi','034b629d3dc2c14f69ee3fcb601c7c8d34dceb285481c68d7daad9e8a911f0b4',26931),
('creative','planner-2027-creative-17','Moon Washi','430363c1bd4d47b1cb2f8c4f8cbaca408b5b7900f5612f9b15ee0f9cc43cdb18',27647),
('creative','planner-2027-creative-18','Floral Washi','155e57a70ec995d0d5e9756d6d50e800dc449b048020080ef03636dc63112e67',31636),
('creative','planner-2027-creative-19','Ribbon Bow Left','b7e942ffeed0ee161e517c94ecc68755126cee4739a966063969504367948a9a',28695),
('creative','planner-2027-creative-20','Binder Clip','0c9cddff4a40382d528edb5d02a646236678a5d4c985a627add9de4da3272b82',28669),
('creative','planner-2027-creative-21','Little Sparkles','c71c683fc1ca3f66d32723a4d4a60a8dd72e882f0f5b3668e63f1202abd0f46e',12029),
('creative','planner-2027-creative-22','Hydrangea Cluster','2c3f99e2bd1d2d07413d36b6b93928f655a399fbe1d183f8360e4c87a028c8ad',46181),
('creative','planner-2027-creative-23','Leaf Sprig','013acdd3bd29f77b8c2a5be5f4a806b7986c68c6c6a5ec83f57336485b8a209a',16061),
('creative','planner-2027-creative-24','Purple Buds','b5837d9a97203a99dc0f577091541a5ffcf135c41df908ee4087f5af134787e1',20372),
('creative','planner-2027-creative-25','Ribbon Bow Right','8d15fa36a608668843c9cb2aec85a4bed21b7d0f9fe7eb1cfb22492ed319814f',30928),
('creative','planner-2027-creative-26','Gold Heart Clip','e05fabd6e0784382ad863909081e90508c9edbc59c6085291f24410f5a867666',19970),
('creative','planner-2027-creative-27','Heart Doodle','de0e4f8d921cd281ff8cd6fd046b55ca1ab6175963d2c003323f91ad96b32c18',15474),
('creative','planner-2027-creative-28','Four Petal Blossom','325f06eecf5ee52d6f25befd9c4acdb316e9a74a3f733a11b68d4b3770fc71c0',28869),
('creative','planner-2027-creative-29','Berry Sprig','283aebe6f0d3a533241ce94c416ea242629a018565b179c6a258253b947e0b1d',28211),
('creative','planner-2027-creative-30','Botanical Sprig','0799c1deac2ba46d355ef3e6615a8fae82b203288e306cf3b1890023aa392dfb',26221),
('everyday','planner-2027-everyday-01','Morning Routine','40d4e210b334ecd8489746894c68720193ebd8a16d5066d301cfeaa30f04a102',72721),
('everyday','planner-2027-everyday-02','Top Priority','f3167892bf955ac0370146068155aa0efb047d3987680f8e7af0852bff8c5d70',58761),
('everyday','planner-2027-everyday-03','Coffee and Macaron','76279cbd7e13030575b4f0376ed05705634e781c67126ead91c199dc00fdb6a6',58036),
('everyday','planner-2027-everyday-04','Me Time','c32f1d8236ee435546da1a8d5ef8330364e24f1f95301d49ae7fcd38f7e312bb',54171),
('everyday','planner-2027-everyday-05','Grateful','96c826acd2db8b160657abec5eea562382756fa50b91254d1fd4a9b4b633f5b9',50250),
('everyday','planner-2027-everyday-06','Gingham Heart','1f481c2c922f641489f9a68c7fea3f693969e93be613fd87db1fdc5112c1fb78',45130),
('everyday','planner-2027-everyday-07','Reset Day','2d85279abe609fae53b7f7afa737b97d492cd6c78591fe85dc94bd26d9bf5076',53353),
('everyday','planner-2027-everyday-08','Floral Checklist','bdd46efffe410212c27047dcb43570e4cce80a9518919c8a0bbc6fc48660997f',54917),
('everyday','planner-2027-everyday-09','Little Joys','7cbe5e5ba636b957fdf6f03669fdd0aa547c6b07b327802f77d538d470b36981',54012),
('everyday','planner-2027-everyday-10','Ribbon Checklist','28395241574f5376bd56eebb1116cef4a5044b34261d21df924896b3f707d10a',46307),
('everyday','planner-2027-everyday-11','Satin Bow','cb41cfab4be054cbc229aa9c21c08f43e92e1d4e37543f5dae6265ccb194c30c',39582),
('everyday','planner-2027-everyday-12','Golden Sparkles','5fb774820f0c040a898f6f98fb3bf9956bcc5975dff671994886b80dfb35154a',16566),
('everyday','planner-2027-everyday-13','Two Hearts','08b38e6b6ab19493aa379c7c7c43d46d990795b45fadc81f1ec44c0deea57f1d',38366),
('everyday','planner-2027-everyday-14','Ribbon Books','534c6b4b542f173474cea366f78a55e6562c164bd8962765844412c262671349',69815),
('everyday','planner-2027-everyday-15','Gingham Washi','83e6c2bcb96180b1c600900c1f136e04f7d92fc7865ceffa22dbb2c278ad8c5a',26515),
('everyday','planner-2027-everyday-16','Floral Washi','f6469449993f6907ac631e57192d5ee5761ddaf4d94d00d340173d7b3de20d6f',36840),
('everyday','planner-2027-everyday-17','Peach Bloom','8796f73bef832275e05e94281ad19865f4ba1d4aa06f69dc54dd3224d49edcb7',46686),
('everyday','planner-2027-everyday-18','Pink Bloom','d156431292f36b0306485aaad98bb3ee6be2e9a18812d8c2eb85a98e146bce53',38671),
('everyday','planner-2027-everyday-19','Tulips','412ef8d61906b354e8bdb27c734bbf139596808176e89e14690165ab20207eb7',42989),
('everyday','planner-2027-everyday-20','White Blossom','e8bad5033a6eb142905f6bcae2b7ea3c3863eae8250da3a0f4d1cb0150e58f53',44790),
('everyday','planner-2027-everyday-21','Green Sprig','bfa55ce7b468b72a9568ae3bcb0f4e64e277484e0d75c1a2947c26c8769dbd31',29486),
('everyday','planner-2027-everyday-22','Berry Sprig','8703bb11b4ab4f7a92a376f097afea803c290208f203f5042385b4eea721603b',32226),
('everyday','planner-2027-everyday-23','Ribbon Bow','31f7da2176cec8aabae1f5c29cac7d3e655cd87e06e81e355f5daeb3c1c33d78',36815),
('everyday','planner-2027-everyday-24','Macaron','1fabf2ef048a73fb03e2a287bb1d989c1b87ba5e7e387d6adc47cddced0a7d2a',30911),
('everyday','planner-2027-everyday-25','Candle','5f2153eb3130f7de0a272aefbec5b3d233965cb24159054a3a9160983e4ceb0d',41946),
('everyday','planner-2027-everyday-26','Book Stack','1f9c15860d83d746545fbaa1349f8c310bc2806d1075af4a598e625b7fda04b7',55032),
('everyday','planner-2027-everyday-27','Knit Blanket','501a512ff1725047631cc09aec804eaa0463732d0f53730611d692f00db0e245',56648),
('everyday','planner-2027-everyday-28','Latte Art','174d199222ff7d118c4d01c2fdf16a692e5db3f6d60ecbb6c6bcf62b60290eaf',54050),
('everyday','planner-2027-everyday-29','Two Sparkles','92c61def40dbbc5f17220dc23c9d1dea5307cbd81b9243a94cc9cdbc0aa776b7',16831),
('everyday','planner-2027-everyday-30','Pink Heart','dd8690a9148302075b337df0f448bc132d4071405eb309c404285969bd56c652',21286),
('money','planner-2027-money-01','Pay Day','361ff9c9f4f1cd879726851b8ed965bf0ce9516746fd586d9abe542b3a5a834c',69860),
('money','planner-2027-money-02','Budget Check','46b59224b5a4c55e6502a563d2783aa0a3fce7a8b8f83785eaddb968d9c320f8',53630),
('money','planner-2027-money-03','Bills','157719006fea846d562562e710c9893dfa9cb73c79e698ee870507d25b47cd12',55396),
('money','planner-2027-money-04','Save','0e9dac5d7ffbdbaa2bfc3eba83bac667ccb431500d23f5c777c4cd0b2bab4ebb',60148),
('money','planner-2027-money-05','Debt Payment','5cf6154d30fd9acf8e5e0dbc820b6c80106308693b0312dbd6c9fe10455e968b',55876),
('money','planner-2027-money-06','Money Goal','6c4a0964f03450408d56ab96cd0b4b70791d156c013cacb26d63167eacf433fc',67212),
('money','planner-2027-money-07','Growth Chart','a3b2bf2a19506678ea97110bcc307742731832f0e8a93790ae86c876bc87fac5',33099),
('money','planner-2027-money-08','Wallet','1169b606ccf11d19c89c69c1e0287e0d486f4a87139578a8c67a929dd529002f',53491),
('money','planner-2027-money-09','Gold Coins','1374fac400c606d6b056117aa5b1a2baf30ab1d8e658b5f575333fb4e1aa835b',43520),
('money','planner-2027-money-10','Goals Checklist','50d5b1a414f8dcc9a67b7824f7f4ea0cf4cf6e57055c7d58adc5b35494523809',57217),
('money','planner-2027-money-11','Olive Check','2cc8f90c844f9a0d91d2db97180a58ef1a0cbf38ebeb7f394f9a84444588c3a1',10080),
('money','planner-2027-money-12','Pink Check','115c6e770af9374e1974e1a7fe8087fe3310847f6e4c57c3cdb76d6c9e3da235',9320),
('money','planner-2027-money-13','Cream Check','ed7ad21e7009541fd99b21c1cc4dc054854992cf89137aed830d8b80364739f5',9365),
('money','planner-2027-money-14','Gold Sparkles','850a158ceb7d49561a25f7da626a71357cce4ad09aebc3d43a5ff68b105d8945',21333),
('money','planner-2027-money-15','Satin Bow','1385f595109538077eeca433dc1e25473744bf1276cd292325a73fbe69f1d775',36166),
('money','planner-2027-money-16','Gingham Washi','fc499c116d2cda3c19ea76106a92a14396ac481d9f501cf7b09db56718ffe8c0',18428),
('money','planner-2027-money-17','Floral Washi','aced5e97d156700eb8388543ab4a02b6de19a48c6ddf3b11d0aa41a553c9a475',24229),
('money','planner-2027-money-18','Leaf Sprig','9bed936fb46abe04a37057e35680481f79affa2c12f677dbedfae4d00ef74a3b',23509),
('money','planner-2027-money-19','Cream Flower','d791664d20dfbe996007ec31825c8572f6512c3879da8adcad2b9d10a039232f',35216),
('money','planner-2027-money-20','Book Stack','f9b5e075aa8d2fc9712586cc18a841ec75cfc673e2ba390bb7cc2445a7cc53d3',44845),
('money','planner-2027-money-21','Piggy Bank','bbd26249133d0643ad98b3242eff77257a7938f6c1c3d1dba87665f7068ca281',47632),
('money','planner-2027-money-22','Money Bag','cc70a34130cde4df19d0c09f1daa66077eee9bc17a74d270e7705318e82c01d9',55679),
('money','planner-2027-money-23','Calculator','879f8b8b7d63c5d36c3e0b5f0aa6289b7e1816609ef5040c42a292f9800d6cd0',47320),
('money','planner-2027-money-24','Plan Checklist','4bfab93de47bef82535937a203c2459093fdec6c988069a66fff59311b529d5e',56631),
('money','planner-2027-money-25','Target','0b20f91ae6144d21dfd6fe07c298d6bb4257d520a36963a5bfa8d8cd6701098e',48822),
('money','planner-2027-money-26','Calendar','85a7d4f3acc16b49f7385e1a8879b23a295ec969e80e308989bd4d6f1a9a088a',50766),
('money','planner-2027-money-27','Lightbulb','c0fae4c696308c9179e77c71e946cccaa9419269795055cde3872b44a9b0a067',35208),
('money','planner-2027-money-28','Goal Steps','e10e706acbd39354a349d6be0d00b954ddaa13c32e5753484223561caa18c83c',36767),
('money','planner-2027-money-29','Plant Growth','5f5aad948c8861de1c6fed233ed0ee47bcc0262bdb2b6d8e264eaf557def6e4d',39292),
('money','planner-2027-money-30','Trophy','3a6d909e0affb56ab7a577dfcd9b9e2fad3c9f05e8c954c606833a2196f29f1b',56831),
('money','planner-2027-money-31','Line Chart','11ae365356e21b99f144257a79e78061546104361c03cbf04308571c7dbc1210',33257),
('money','planner-2027-money-32','Hourglass','9ee8d0b7d43bed7f086095a0eab0de53e3476b07535025774bd36983c5446cd2',45905),
('wellness','planner-2027-wellness-01','Herbal Tea','a7ebf0793ab0336d2a648701e5398264fb70fdc29dbca99f2c760792034c61d8',52485),
('wellness','planner-2027-wellness-02','Breathe','e8fb16268ad365244dac4a2eb841356bf4238513ea5d617203ceb9bd4abef78b',55798),
('wellness','planner-2027-wellness-03','Crescent Moon','684b68d8744354d29962aaa0b274366c1d2e16b17e39e38fe27b36834ee77b36',47280),
('wellness','planner-2027-wellness-04','Water Bottle','001e5d4ceae62b2d2e5581648091b7efef4f4518852175a068ab2021b315c720',39430),
('wellness','planner-2027-wellness-05','Hydrate','b9c35a39869eef6b0e013170354ccb671d81fc71d940a95f918b093fd2f13d12',49106),
('wellness','planner-2027-wellness-06','Sunrise','88e6dc992d2c114c80dad8d815b4a4be7ae11dd50b24f79adfd2d20a1efe7aa7',43785),
('wellness','planner-2027-wellness-07','Rest Day','99d2645083496c31ab0cc7bc58feaa850d16cb2cb8a458acde7d33db87d42340',58851),
('wellness','planner-2027-wellness-08','Gentle Walk','e71cc199c1a14ce3525be4741a200dbcdb55d71d5701f71b57aa2468dafd8e48',69423),
('wellness','planner-2027-wellness-09','Mood Check','433898ff74d376e187baae9bd995c7958a4d2089cd8b2328f0e5f9e22a5e339c',56527),
('wellness','planner-2027-wellness-10','Self Care','55eb0e0c5e662befdd6d9e8d81b94d2133310cab893f258c26374ef26bcecf49',64899),
('wellness','planner-2027-wellness-11','Pink Flowers','38263dc9a506193dca6933003dc15f77c5d0c1bd8c2bf55b3f14fce39acca816',39220),
('wellness','planner-2027-wellness-12','Leaf Sprig','8553f4b2ae155885dbeb642ac6fd110dbd321e3e0e074859d9454441139cab0f',33166),
('wellness','planner-2027-wellness-13','Water Drops','89b3aab651ef9e4ff629cbda3e532b81b717f97b6f140bfa79ff7f260d6074ab',26299),
('wellness','planner-2027-wellness-14','Golden Sparkles','eae6b7b4016587be2554eba14c4a95f3759667cdba8e5dcf5fc00b5d8006cf36',17668),
('wellness','planner-2027-wellness-15','Lily','243a05c8d1060fca593a99ef579b7acd9da3eac4c206afa9f1ee5c243304e90f',43939),
('wellness','planner-2027-wellness-16','Gingham Bow Washi','2bfd924ccd71a94e98416d01f512baa56debf249e0febf4a4b5c9725577a7574',39591),
('wellness','planner-2027-wellness-17','Floral Washi','cac38d39d4452343d2ed2d6148ae169be6c678dcee975336872f9d8f691e69b4',45228),
('wellness','planner-2027-wellness-18','Botanical Heart','fd66e87919abf96b41023794f81a28b5af0356561215bceab6c3971f7ca51053',42460),
('wellness','planner-2027-wellness-19','Spa Stones','22e47b37b1f2c47482d97c12ae1aeea95f7e9fd1870ef5e67b17e62faaec6376',37839),
('wellness','planner-2027-wellness-20','Diffuser','ede99ca08a30533eb0d6e5e24103905d208021860cdccd9f00f7dec9bcfbdf8e',38165),
('wellness','planner-2027-wellness-21','Books and Tea','2f5497a26948de246d82ef17c5177194a53fbf1d5a74579fff8ef40af23bb6a3',52321),
('wellness','planner-2027-wellness-22','Open Journal','f178ed50f0f464bca6668f015846b49e26f7c0a00be5da2e316ac17dc1c94ec9',43130),
('wellness','planner-2027-wellness-23','Headphones','60bf8c8f1e8f2ec779271fff83a52a4e1db73507a4bae81909c67db26a519ed1',42407),
('wellness','planner-2027-wellness-24','Yoga Mat','9751e3ae3a966de1d1e4bb57ce5dd4d788b0d4fd64bc9e2a7cc35a95554ef08d',36366),
('wellness','planner-2027-wellness-25','Lotus','e946e61d42a8c95c5273c85807d2dafd0a7b8e598a27799f39e714d53c4ac9f1',33432),
('wellness','planner-2027-wellness-26','Meditation','78d7b78cf34f190d212b69f5f4d2831cba3281fa023ee18af554c8f797cda7c2',38315),
('wellness','planner-2027-wellness-27','Hammock','0392879a718dae8a51bddc946a5cdffb67383126883f9721d08c3510a8338575',53614),
('wellness','planner-2027-wellness-28','Mountain River','ad00bd32d71d84e52e6f27ae025d97ae430087a31e24f80566c85315446a56e6',48899),
('wellness','planner-2027-wellness-29','Signpost','bea92d2f26c6c542ebe9fd6c1524ba8f7c3f5bb07452b511ef226cef4320ffd1',32407),
('wellness','planner-2027-wellness-30','Radiant Heart','deed1023e9f72d15d0f32e1ff87f9fea8204d5c37920ed164866c0de34f6c46a',35751),
('wellness','planner-2027-wellness-31','Flower Watering Can','3e287c2b92e72834a05e0f4726f7c86d388eb68e669c9e45a181591dbdb4fbc7',53689),
('wellness','planner-2027-wellness-32','Fairy Lights','c9134fbb4144641e6f03b25a4dc9eaf8a6462dc0695c6556fa2b048ff9746120',45397),
('wellness','planner-2027-wellness-33','Leaf Tea Cup','5a7210e70dd08793994245141b9d03037fa9117fdfebfd09671cb8465286e0c2',46024),
('wellness','planner-2027-wellness-34','Succulent','f98ccd139f52491f89c25cf7b8dffccfaf4c9737507b96e20b1b03f0d01348a2',46579),
('wellness','planner-2027-wellness-35','Candle','cb4e35bff20fc5dacc54340d9791b2254df745f52f1b4e8109c47c43a2fcde1a',44694)
) AS v(edition,asset_id,title,sha256,bytes);
-- Immutable version manifest; fail closed if any verified R2 receipt no longer agrees.
CREATE FUNCTION public.pp_planner_included_verified(p_edition text,p_version text)
RETURNS TABLE(asset_id text,title text,key text,bytes integer,sha256 text)
LANGUAGE sql STABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 SELECT a.asset_id,a.title,r.r2_key,a.bytes,a.sha256
 FROM public.pp_planner_included_artwork a
 JOIN public.stickers s ON s.slug=a.asset_id AND s.storage_path='catalog/'||a.asset_id||'.png' AND s.status<>'archived'
 JOIN public.collections c ON c.id=s.collection_id AND c.slug='planner-2027-'||a.edition
 JOIN public.pop_peel_r2_objects r ON r.bucket_id='pop-peel-originals' AND r.object_path=s.storage_path
 WHERE a.edition=p_edition AND a.version=p_version AND r.r2_key='originals/catalog/'||a.asset_id||'.png'
 AND r.status='verified' AND r.verified_at IS NOT NULL AND r.mime_type='image/png' AND r.sha256=a.sha256 AND r.source_bytes=a.bytes
$fn$;
CREATE FUNCTION public.pp_planner_included_stickers(p_token text,p_edition text,p_version text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v_grant uuid; v_items jsonb; v_expected integer;
BEGIN
 v_grant:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_grant IS NULL THEN RETURN NULL; END IF;
 v_expected:=CASE p_edition WHEN 'everyday' THEN 30 WHEN 'wellness' THEN 35 WHEN 'creative' THEN 30 WHEN 'money' THEN 32 END;
 SELECT jsonb_agg(jsonb_build_object('id',v.asset_id,'title',v.title) ORDER BY v.asset_id COLLATE "C") INTO v_items
 FROM public.pp_planner_included_verified(p_edition,p_version) v;
 IF jsonb_array_length(v_items) IS DISTINCT FROM v_expected THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('items',v_items);
END $fn$;
CREATE FUNCTION public.pp_planner_included_sticker_asset(p_token text,p_edition text,p_version text,p_asset text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v_grant uuid; v_asset jsonb;
BEGIN
 v_grant:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_grant IS NULL OR p_asset IS NULL OR p_asset !~ '^planner-2027-(everyday|wellness|creative|money)-[0-9]{2}$' THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('key',v.key,'bytes',v.bytes,'sha256',v.sha256,'mime','image/png') INTO v_asset
 FROM public.pp_planner_included_verified(p_edition,p_version) v WHERE v.asset_id=p_asset;
 RETURN v_asset;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_included_verified(text,text),public.pp_planner_included_stickers(text,text,text),public.pp_planner_included_sticker_asset(text,text,text,text) FROM PUBLIC,pp_worker,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_planner_included_stickers(text,text,text),public.pp_planner_included_sticker_asset(text,text,text,text) TO pp_worker;
COMMIT;
