-- Activate only after Worker and frontend compatible with both old and full collections are certified.
BEGIN;
CREATE TABLE public.pp_planner_catalog_bonus (edition text NOT NULL CHECK (edition IN ('everyday','wellness','creative','money')), asset_id text PRIMARY KEY, public_id text UNIQUE NOT NULL, title text NOT NULL CHECK(length(title) BETWEEN 1 AND 180), r2_key text NOT NULL, sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'), bytes integer NOT NULL CHECK(bytes BETWEEN 33 AND 4194304), CHECK(asset_id ~ '^planner-2027-(everyday|wellness|creative|money)-[0-9]{2}$' AND asset_id LIKE 'planner-2027-'||edition||'-%'));
ALTER TABLE public.pp_planner_catalog_bonus ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_planner_catalog_bonus FROM PUBLIC,pp_worker,anon,authenticated;
INSERT INTO public.pp_planner_catalog_bonus(edition,asset_id,public_id,title,r2_key,sha256,bytes) VALUES
('everyday','planner-2027-everyday-31','functional-planning-appointment-calendar','Appointment calendar','originals/catalog/functional-planning-appointment-calendar.png','f8cb60dc660a4cbd30c450b8c77665da3fa5f0777c2f88fa6074aa11687ab0d5',2417106),
('everyday','planner-2027-everyday-32','functional-planning-tidy-laundry-basket','Tidy laundry basket','originals/catalog/functional-planning-tidy-laundry-basket.png','0899da1ea695f3d9616bb708abc6423bdbc991b296e356e0f4f88a6050556bb4',2177287),
('everyday','planner-2027-everyday-33','functional-planning-weekly-planner','Weekly planner','originals/catalog/functional-planning-weekly-planner.png','32d92e9f4c07f563cc2941112aa218e314669d07b924c7c240c9a959d3f27510',2122217),
('everyday','planner-2027-everyday-34','functional-planning-completed-task-woman','Completed task woman','originals/catalog/functional-planning-completed-task-woman.png','2eaa43c2101f0507b778a2cdab85481efb64c7cea6f3bdafffbf04d15df6e50c',1746003),
('everyday','planner-2027-everyday-35','functional-planning-brain-dump-notebook','Brain dump notebook','originals/catalog/functional-planning-brain-dump-notebook.png','0ed12d40d6cc21070074af9fa76349f76f0e439fb65ea5eeaccf8bab08b715b6',2532061),
('everyday','planner-2027-everyday-36','diverse-lifestyle-laundry-day','Laundry Day','originals/catalog/diverse-lifestyle-laundry-day.png','0ec0e732dfa736712c117c04187c9e1c1e980b7c241b3e3279fa9c0c633a333a',1580527),
('everyday','planner-2027-everyday-37','diverse-lifestyle-coffee-walk-friends','Coffee Walk Friends','originals/catalog/diverse-lifestyle-coffee-walk-friends.png','89871370766fb3a2a9b0d79079021ac52dd98490e64bd096276b3b9b65f8abc4',2343734),
('everyday','planner-2027-everyday-38','avatar-02-hijabi-grocery-woman','Hijabi Grocery Woman','originals/catalog/avatar-02-hijabi-grocery-woman.png','8614d03834ce46b95caf99ee5e3a879cc93b94c8e712e49bc00dbf021b9a060b',1063229),
('everyday','planner-2027-everyday-39','sparkling-powder-blue-cleaning-caddy','Sparkling Powder Blue Cleaning Caddy','originals/catalog/sparkling-powder-blue-cleaning-caddy.png','d5ed422609ee83a6a4d2e9e4721099d72994b9ae0d2563bb4fc1a824e34fa70a',2060270),
('everyday','planner-2027-everyday-40','functional-planning-keys-and-wallet-bowl','Keys and wallet bowl','originals/catalog/functional-planning-keys-and-wallet-bowl.png','874752f381a40bb4c567334c5db73a747cc7a60aa0d1f59303fb5017f1903d3d',2235405),
('everyday','planner-2027-everyday-41','studio-a8a1f17e-3a2d-482d-a573-ebbeb60c6088','first sip coffee','originals/catalog/studio-a8a1f17e-3a2d-482d-a573-ebbeb60c6088.png','fbdd9840b0f32c7c96b91fef8f9331d3b20626439adcf95edfe64a2257976893',1286262),
('everyday','planner-2027-everyday-42','studio-6db725c2-4fbe-4416-8947-e5b0838824e0','clean sheet day','originals/catalog/studio-6db725c2-4fbe-4416-8947-e5b0838824e0.png','bb85561ea3a9dc9c07e9617c4e92ef42df93fc7475c0b208f80456806a262bdb',1902071),
('everyday','planner-2027-everyday-43','studio-dfdcb3c7-6c87-4f25-b360-d13a8d671ed3','cozy slippers','originals/catalog/studio-dfdcb3c7-6c87-4f25-b360-d13a8d671ed3.png','a52a5f00c3fa0686d623fb13b0acdc73d414a810fe7f413b9086ea1a947f727c',1588482),
('everyday','planner-2027-everyday-44','studio-e5676b88-2379-4b2d-9930-8ffcc04390be','market tote baguette','originals/catalog/studio-e5676b88-2379-4b2d-9930-8ffcc04390be.png','b626e4e9f71522ce2525d5c59b5300fa5ff27db50ed3f867aa49d4e033a4b277',2190732),
('everyday','planner-2027-everyday-45','studio-1721b0b7-6ede-4ca5-816f-fd65fde4527e','sunday pasta bowl','originals/catalog/studio-1721b0b7-6ede-4ca5-816f-fd65fde4527e.png','0467485e6f5134efd07d0d964947ebab7f34e6cb7a385522f25b2e7e1ac6f0e4',1782072),
('everyday','planner-2027-everyday-46','studio-4ef1c74a-3dba-4aed-9093-2582ecddbd86','farmers market flowers','originals/catalog/studio-4ef1c74a-3dba-4aed-9093-2582ecddbd86.png','aeb51e2764ccf497ebba774bc1f134f4b120cc84b250fad1eacadc187c05d0e3',1760450),
('everyday','planner-2027-everyday-47','diverse-lifestyle-book-club-woman','Book Club Woman','originals/catalog/diverse-lifestyle-book-club-woman.png','1fdf026e6ad82ee34eb058e783b8979e45906f9524cf83cd35986657849770bd',1740731),
('everyday','planner-2027-everyday-48','diverse-lifestyle-brunch-friends','Brunch Friends','originals/catalog/diverse-lifestyle-brunch-friends.png','0d2fd1d014084b026427e20016b37b4890c56f7c1f7916ca5ac3e5f89445609f',2508941),
('everyday','planner-2027-everyday-49','studio-9e6109f8-e709-4db7-ac11-e4e3c85aed17','tiny celebration cake','originals/catalog/studio-9e6109f8-e709-4db7-ac11-e4e3c85aed17.png','a88dd8ee4a9837db79a564d43fb8a18fe114eb4520b82d91fae3a40c9991775a',1326817),
('everyday','planner-2027-everyday-50','diverse-lifestyle-home-cook-man','Home Cook Man','originals/catalog/diverse-lifestyle-home-cook-man.png','cf5a02a37e5907589f5600e62af91376cc164a76679fa20e276e61051abd0c52',1804648),
('everyday','planner-2027-everyday-51','pp-7b019cb08ad0','Café helado corazón','originals/catalog/pp-7b019cb08ad0-a939364ed1cf.png','a939364ed1cf8d7ba24497a5462264eaf1e979681d4fc499bcf1d04a1b242ff3',345704),
('everyday','planner-2027-everyday-52','pp-5abd41c0fdc7','Croissant con lazo vichy','originals/catalog/pp-5abd41c0fdc7-201f30d34df3.png','201f30d34df334ac394dc202dc22d66278d133597eb79b594b782ac8e64eec6f',436916),
('everyday','planner-2027-everyday-53','pp-4af391aacae1','Libros vintage con cinta','originals/catalog/pp-4af391aacae1-5017fcea0acf.png','5017fcea0acf09a739e75b9179da62b39236be3ff0271db7360420f9f84189a3',590967),
('everyday','planner-2027-everyday-54','pp-19ab01e8d119','Perrito salchicha con lazo','originals/catalog/pp-19ab01e8d119-1c356f60ceb2.png','1c356f60ceb21fbda416bc97fc3b8c2da6b20f581e52e7e19a87c34a07cfea8e',317584),
('everyday','planner-2027-everyday-55','pp-61c5606deb23','Lazo de organza azul','originals/catalog/pp-61c5606deb23-187a7b729d6b.png','187a7b729d6b406a66e932fece730281e8217fdf9a3c6763cc84e17e7073dece',429635),
('everyday','planner-2027-everyday-56','pp-188e543a909b','flower vase','originals/catalog/creator-0e9e96e2-3405-4c4f-8333-fce8ca5c0121.png','ba636759fa109bf9d31891e3f2751f59d1acce28ff3078c52444a90936db919e',828882),
('everyday','planner-2027-everyday-57','pp-1dc63786b098','daisy flower','originals/catalog/creator-411d8b72-69a6-4ed0-a523-e7cc89e13c03.png','470adb9192f16f20e9397c85231d53f5f5edd0c204401c98d32703f2426c2107',822666),
('everyday','planner-2027-everyday-58','pp-85931916d0e8','flower postage stamp','originals/catalog/creator-ef050a37-082a-4bf5-9df0-7278c15d2c3d.png','9c9fc4c77e0211f5efd656ffe4e96affd21cfa7e733f3e1895efea4072dd9bde',1240181),
('everyday','planner-2027-everyday-59','20261130-charm-pearl-handle-bag','20261130 charm pearl handle bag','originals/catalog/20261130-charm-pearl-handle-bag.png','5ebb80333ed6026163f1a69a3c0f4571f9787cee5771017ac09fff8a90d6fa8a',2043830),
('everyday','planner-2027-everyday-60','pp-fe39afde6d72','Carta de amor','originals/catalog/pp-fe39afde6d72-6fe27f645673.png','6fe27f64567328a9c4ac8a69567f88086b0393919221e6accdb16cfef4ac86dd',478205),
('everyday','planner-2027-everyday-61','diverse-lifestyle-mom-groceries','Mom Groceries','originals/catalog/diverse-lifestyle-mom-groceries.png','2c1e39c2017b829daba0a89d1c3f19bb29971b69c62b617a48d5e9e180194225',1807180),
('everyday','planner-2027-everyday-62','diverse-lifestyle-gift-wrapper','Gift Wrapper','originals/catalog/diverse-lifestyle-gift-wrapper.png','40a82d5f93c2e42d725844c5525fb049cbab8335d4be8738e31b41705d057c45',1752524),
('everyday','planner-2027-everyday-63','diverse-lifestyle-senior-gardener','Senior Gardener','originals/catalog/diverse-lifestyle-senior-gardener.png','8a3ec9defe9c25f2497a8ae671c4e83840f87ffc65d3bce92f7f4d3c2abf3bb4',1974682),
('everyday','planner-2027-everyday-64','avatar-senior-dog-walker','Senior Dog Walker','originals/catalog/avatar-senior-dog-walker.png','41ac18f1f2423dd047048884a359729749898c73b68ff943cdc4c9e99477ab27',1416527),
('everyday','planner-2027-everyday-65','diverse-lifestyle-thrift-shopper','Thrift Shopper','originals/catalog/diverse-lifestyle-thrift-shopper.png','536852319c87072a93d0a9bc523671ff97c3b32f37ce3997305e7e04879b5ba8',2142240),
('everyday','planner-2027-everyday-66','diverse-lifestyle-rainy-day-man','Rainy Day Man','originals/catalog/diverse-lifestyle-rainy-day-man.png','bc13aa3489a95e6e25096ac681db1792cb5bca0f9bbf2648c168a91c21b43541',1649794),
('everyday','planner-2027-everyday-67','studio-241db467-2668-4be1-bb64-e31f080c749d','fresh laundry socks','originals/catalog/studio-241db467-2668-4be1-bb64-e31f080c749d.png','1ca82874384a0cdd655fb05d3cc9703509ed3e0bba730c7a4804b90c33d5fe14',2140613),
('everyday','planner-2027-everyday-68','studio-668a63c9-2398-44a3-a11d-3dac9a2e4af4','home keys ribbon','originals/catalog/studio-668a63c9-2398-44a3-a11d-3dac9a2e4af4.png','aa3c874f594fa36b9c528ae020ab2ba93852aa8d74e4dde07115f4d1c40254b6',1453613),
('everyday','planner-2027-everyday-69','studio-3d5a6570-386c-4bd5-baf8-7246cf0da19c','pastry and tea','originals/catalog/studio-3d5a6570-386c-4bd5-baf8-7246cf0da19c.png','de1a0de6dec289334d6a9a0edcbcca130e7cbd613d39fcb04d4f0cfdba0b75e8',1849510),
('everyday','planner-2027-everyday-70','functional-planning-two-minute-routine-timer','Two minute routine timer','originals/catalog/functional-planning-two-minute-routine-timer.png','fe6c9aae1cc4f1ec0e81b83be8a4bf63407bf0d9d85cf7b73fe97e07ab74a8bb',1959006),
('everyday','planner-2027-everyday-71','pp-67c8860499c3','espresso cup','originals/catalog/creator-2fc12fa2-6eb8-4977-9391-57762122ad29.png','5074fb02e1d598b19cd15b12f8948ea12d8dea72a37b438be0e237ce6ce3a00a',949370),
('everyday','planner-2027-everyday-72','pp-7c7d7bd8f549','Lazo vichy mantequilla','originals/catalog/pp-7c7d7bd8f549-7570bd947f58.png','7570bd947f58222441fe1de1ffa18a3774e8dda2e13162d1927f3e33c18e1708',630663),
('everyday','planner-2027-everyday-73','pp-252f70e2c851','cherries','originals/catalog/creator-2a0b6ef0-9609-46b7-bdaf-218daa598ee6.png','64badd153da9cd5ac2db1630784c769839132e26034348df44954e32ca54d96f',928160),
('everyday','planner-2027-everyday-74','pp-f0a70ee5ac43','blue gingham bow','originals/catalog/creator-c9b76eef-99b7-4467-96e6-bcd7b0617742.png','3cdc85adb4d0ee4a0cb58aefadfb35cef0f82cf46697e9c7940ae913bea40532',1127069),
('everyday','planner-2027-everyday-75','studio-042ad3ce-d1c1-4c81-b29d-bf7563d8d2ad','rainy window mug','originals/catalog/studio-042ad3ce-d1c1-4c81-b29d-bf7563d8d2ad.png','611701b435dbd437eda7bd033963c1c8a006785e3448b7a40a701b86f227ce06',1716778),
('everyday','planner-2027-everyday-76','studio-ce76cffa-b40c-4e37-ba7b-7bf236d5ba9b','sunlit cat nap','originals/catalog/studio-ce76cffa-b40c-4e37-ba7b-7bf236d5ba9b.png','b24148b9dffe5e6925fe28febd3741274a437f49464c14516612eb5c8db1856a',2161434),
('everyday','planner-2027-everyday-77','diverse-lifestyle-beach-day-woman','Beach Day Woman','originals/catalog/diverse-lifestyle-beach-day-woman.png','ee21e7be8f77f45d52db10bc49dae6dd8b0225dcd74db183cd8086cd151ee70a',1735013),
('everyday','planner-2027-everyday-78','diverse-lifestyle-farmers-market-man','Farmers Market Man','originals/catalog/diverse-lifestyle-farmers-market-man.png','c66066a5bb45ebe4d5a2ebd2fc2553cd6ae7d937a5655e5f15cd6993bc30e282',1676230),
('everyday','planner-2027-everyday-79','exotic-florals-flower-market-tote','Flower Market Tote','originals/catalog/exotic-florals-flower-market-tote.png','ffd756fd9ddd093fc72d7b3cca2a6152724e4f15f93d9eca5fbd3548e015d2b6',2156745),
('everyday','planner-2027-everyday-80','studio-60211399-2ec1-4733-b3ab-844b5cf1753f','book vase flowers','originals/catalog/studio-60211399-2ec1-4733-b3ab-844b5cf1753f.png','c6407980262067aff17b9d3ae16c34fefbf8e788ea4d7143e82972f2cf0986de',2332663),
('wellness','planner-2027-wellness-36','fitness-freebie-strength','Dumbbell workout','originals/catalog/fitness-freebie-strength.png','3efe850acca7e0251901bf62cbde39fe7b53d07e4afc4a45e0cf36091cece0a1',688664),
('wellness','planner-2027-wellness-37','fitness-freebie-pilates','Pilates workout','originals/catalog/fitness-freebie-pilates.png','65888815e67c45c49948925a345899e30ede786c1ffd5030e11c3baeb5557b26',974417),
('wellness','planner-2027-wellness-38','fitness-freebie-yoga','Yoga stretch','originals/catalog/fitness-freebie-yoga.png','1f32d5e083f2d66c33c8f317168c243549fa61bd0cf73eec6e5509f02dbc5670',1339338),
('wellness','planner-2027-wellness-39','wellness-fitness-yoga-instructor','Yoga Instructor','originals/catalog/wellness-fitness-yoga-instructor.png','771c89b1c7c010f855af354d1e20093c3abf23a2d19d9369c8d9c70d81ef0050',1504979),
('wellness','planner-2027-wellness-40','skincare-esthetician-skincare-shelf','Skincare Shelf','originals/catalog/skincare-esthetician-skincare-shelf.png','fb782fe7d70a127ad20807a4906376602d4ea8bbf1b15d4433b47a0b8a93c1dd',1816455),
('wellness','planner-2027-wellness-41','skincare-esthetician-spa-appointment-kit','Spa Appointment Kit','originals/catalog/skincare-esthetician-spa-appointment-kit.png','1cf7237771d362e11afee5a2ed812f13879e720420f2d9965e99234eafde4f76',1891362),
('wellness','planner-2027-wellness-42','functional-planning-lemon-water-tumbler','Lemon water tumbler','originals/catalog/functional-planning-lemon-water-tumbler.png','924bc3a6b45d4b73ab2caf3c8c097d30d575775849d090225e911eb48ce6b6a5',2039672),
('wellness','planner-2027-wellness-43','functional-planning-bedtime-routine-set','Bedtime routine set','originals/catalog/functional-planning-bedtime-routine-set.png','527ccf9640491bfec7cdd1d6ab6a7dfad245bb392d28771b11040ad7828ed1fc',2093093),
('wellness','planner-2027-wellness-44','avatar-yoga-mat','Yoga Mat Woman','originals/catalog/avatar-yoga-mat.png','d3edd83ff9ca8c7681408bd366c712cd5468e879166a1d05309acb0d03b4f5c4',1013421),
('wellness','planner-2027-wellness-45','tropical-fruit-market-basket','Tropical Fruit Market Basket','originals/catalog/tropical-fruit-market-basket.png','e088eecf6b755347e88d86a5a1c3b367f2935ca95dd71e1aa3f54deaa07f8852',2535679),
('wellness','planner-2027-wellness-46','fitness-freebie-cardio','Cardio runner','originals/catalog/fitness-freebie-cardio.png','21a9e938c23711086871a0e7bd07cd149a7566e63b0d510ab69072d2472c8a17',804230),
('wellness','planner-2027-wellness-47','fitness-freebie-lunge','Lunge stretch','originals/catalog/fitness-freebie-lunge.png','bb4c61cfe768a7a000cf434102bb377121aad5cd17fb001cc291b67383457317',909240),
('wellness','planner-2027-wellness-48','pilates-princess-02','pilates princess 02','originals/recovered-lab/5e5164c4ce9223c7a31974d00e290e2fb77067bfcbdad0d18bd4aaab97115cb1.png','5e5164c4ce9223c7a31974d00e290e2fb77067bfcbdad0d18bd4aaab97115cb1',365238),
('wellness','planner-2027-wellness-49','pilates-princess-07','pilates princess 07','originals/recovered-lab/5ac536aa6055a4bfd2364e9540bcce655ab1b07de1a705a1340308037d24b965.png','5ac536aa6055a4bfd2364e9540bcce655ab1b07de1a705a1340308037d24b965',604569),
('wellness','planner-2027-wellness-50','skincare-esthetician-amber-serum-dropper','Amber Serum Dropper','originals/catalog/skincare-esthetician-amber-serum-dropper.png','f5aa0ec92d623d2d0f2181268d71489c058725754ed648f060edc3b81a8802f8',977445),
('wellness','planner-2027-wellness-51','skincare-esthetician-jade-roller-gua-sha','Jade Roller Gua Sha','originals/catalog/skincare-esthetician-jade-roller-gua-sha.png','eeb481011914c6acc3de5b6bab7c3c6b716289501270e465b50ea2860b612090',2114412),
('wellness','planner-2027-wellness-52','skincare-esthetician-moisturizer-jar','Moisturizer Jar','originals/catalog/skincare-esthetician-moisturizer-jar.png','242a382399b96ff53e457b4a7af1dd94d5bd02de2f41e04d29dfb456ba0ba2de',1643094),
('wellness','planner-2027-wellness-53','skincare-esthetician-sunscreen-tube','Sunscreen Tube','originals/catalog/skincare-esthetician-sunscreen-tube.png','18e275c5fd569d5eff15145c6fd87b3b1009603851f13d51b2e4c9060fe3050e',664440),
('wellness','planner-2027-wellness-54','studio-c771b5bc-a987-47b8-8882-a6baaff45d41','face mask headband','originals/catalog/studio-c771b5bc-a987-47b8-8882-a6baaff45d41.png','1bf349007927bfd0cab87e319e559ac163264c511dbcdf70b39e5df8eb9cea3c',1742972),
('wellness','planner-2027-wellness-55','studio-9131ce67-ca67-4cc8-881e-8a5d21835193','shower eucalyptus','originals/catalog/studio-9131ce67-ca67-4cc8-881e-8a5d21835193.png','1289040be9897adfdbf492c940a52ec16fff2470c3d0450763a1e6aa89ac44b5',1660392),
('wellness','planner-2027-wellness-56','pp-f79d74d4d7a9','Matcha con lazo rosa','originals/catalog/pp-f79d74d4d7a9-a834a5efa2f1.png','a834a5efa2f1d50d00e9ef2f3e86673b3f6e196fd4c07141eb6c6e05ebb1ea11',298969),
('wellness','planner-2027-wellness-57','pp-5cea3ec9a6eb','Vela vintage con lazo','originals/catalog/pp-5cea3ec9a6eb-5e4904509efe.png','5e4904509efe995f84fea4665df172d44f9c7d9fe83c22d385b7fa1047016fcc',302978),
('wellness','planner-2027-wellness-58','pp-06b8d87585ef','Perfume con lazo azul','originals/catalog/pp-06b8d87585ef-3ab2b0f96296.png','3ab2b0f96296e75ef2ad1799b8ecf7dcaca988322fc71df78485725bdbd47c9b',461985),
('wellness','planner-2027-wellness-59','pp-7a37379840cc','Labial con perlas y lazo','originals/catalog/pp-7a37379840cc-ff743ea3f4eb.png','ff743ea3f4ebbc3d9f7a027bf08f7c2d40c9d9acd38a810ffb790f172a100ee7',303466),
('wellness','planner-2027-wellness-60','pp-4557dd2ab177','lemon blue leaf','originals/catalog/creator-4468af01-0108-4410-a832-81f2f71f104a.png','9ebed5b1c7376f1fc6a7270c555f7e572b76ef5a140026f6b0eaf7efa43d3138',956214),
('wellness','planner-2027-wellness-61','pp-bd4ca4003dfb','golden sun','originals/catalog/creator-7c53f8c8-5cb0-4541-aeee-a32cd5d99679.png','0d9ed6a8c2c7eb68ed1a58eab65c04122e31e2a717ba6a6b8eb8274b58f9ee3d',1175558),
('wellness','planner-2027-wellness-62','pp-846937d69cce','blue crescent moon','originals/catalog/creator-1190e550-75b5-41f7-bfdd-90eb4e6f5ccf.png','28eb8c30a11e7f6611932fdd6fb8eefe981583fa71cbe9a574ab46b67390d07a',888690),
('wellness','planner-2027-wellness-63','exotic-florals-passionflower','Passionflower','originals/catalog/exotic-florals-passionflower.png','389b18098729a6e96fafd2745e35cf76cb9233c0504d4f5a49fc476c2edafc1e',1520736),
('wellness','planner-2027-wellness-64','studio-5c4649d4-dc3d-434e-b4bb-e0eaabf5f741','candle and match','originals/catalog/studio-5c4649d4-dc3d-434e-b4bb-e0eaabf5f741.png','cefee4c31ea51794de2b94bfbb44b10c18ca6f91bf2544a9db0b1f2d820a4011',1571826),
('wellness','planner-2027-wellness-65','studio-48c4a78d-955e-4010-bfd4-7a422d00591e','journal pressed flower','originals/catalog/studio-48c4a78d-955e-4010-bfd4-7a422d00591e.png','e70e2ba932d221bc5a44569abb588050ce02c1d64d7b632e58fbc29bd4b6ee2f',1532582),
('wellness','planner-2027-wellness-66','pilates-princess-03','pilates princess 03','originals/recovered-lab/b08635ef15a00aa4e574199885aabb82f66f86eb6616bcdcbe84ef46574b69a3.png','b08635ef15a00aa4e574199885aabb82f66f86eb6616bcdcbe84ef46574b69a3',341915),
('wellness','planner-2027-wellness-67','pilates-princess-09','pilates princess 09','originals/recovered-lab/57d4ab08a0aab6b5eaea80f13ebaad1cf91be61ab24502c060417d73923570ef.png','57d4ab08a0aab6b5eaea80f13ebaad1cf91be61ab24502c060417d73923570ef',513610),
('wellness','planner-2027-wellness-68','pilates-princess-12','pilates princess 12','originals/recovered-lab/88cf8601b8a167aa1143aa14e6d6bf78ad3e2a0cefe8201ea83f40d250bd5ef6.png','88cf8601b8a167aa1143aa14e6d6bf78ad3e2a0cefe8201ea83f40d250bd5ef6',558846),
('wellness','planner-2027-wellness-69','skincare-esthetician-cleanser-pump','Cleanser Pump','originals/catalog/skincare-esthetician-cleanser-pump.png','b24eba50f9fe403c2d1e3d57c4e8414a3e462306b64cbd8f01547b099c6f49f0',1490288),
('wellness','planner-2027-wellness-70','skincare-esthetician-spa-towels','Spa Towels','originals/catalog/skincare-esthetician-spa-towels.png','795d9ff299a569478d2e5f6b254ef8c4c096ec12407de0eb0e374277a58d4004',2418568),
('wellness','planner-2027-wellness-71','skincare-esthetician-spa-candles','Spa Candles','originals/catalog/skincare-esthetician-spa-candles.png','b97e64071a3a14c1a2640426a8572df8501db25718755ed642f36c083723265e',1797467),
('wellness','planner-2027-wellness-72','functional-planning-sensory-break-chair','Sensory break chair','originals/catalog/functional-planning-sensory-break-chair.png','f33ab92db3162d411f1fe6c97b50b334392d1aba7346f74f58b85d9cca4d4553',2045263),
('wellness','planner-2027-wellness-73','functional-planning-fidget-and-sensory-set','Fidget and sensory set','originals/catalog/functional-planning-fidget-and-sensory-set.png','6bce9303f62f6540c24b52651f588d67d1eb14e7855b4e798d016761dbbfb71c',2369302),
('wellness','planner-2027-wellness-74','studio-36f3c857-8f46-4cdc-8ddc-d06327d0c662','favorite playlist headphones','originals/catalog/studio-36f3c857-8f46-4cdc-8ddc-d06327d0c662.png','19db5489b9b469575ad13da12c76d96120fad90dc510d23e232e3dcba6c2f9a3',1747155),
('wellness','planner-2027-wellness-75','creator-green-walking-girl','Green Walking Girl','originals/catalog/creator-green-walking-girl.png','eb1857a123798a6fcbdb181f33945ae12ef24d2ff96e9c0cc816cb52e37e67bc',76276),
('wellness','planner-2027-wellness-76','pilates-princess-14','pilates princess 14','originals/recovered-lab/6ccf9eb212882af8ad5c4d35ca98547522df20b2a71c3ce299dfc6b5c168abc0.png','6ccf9eb212882af8ad5c4d35ca98547522df20b2a71c3ce299dfc6b5c168abc0',637653),
('wellness','planner-2027-wellness-77','pilates-princess-16','pilates princess 16','originals/recovered-lab/f04f74ae44ef70c59e81271e1c42e86e5544204746d26ef97ca482bc9d906b82.png','f04f74ae44ef70c59e81271e1c42e86e5544204746d26ef97ca482bc9d906b82',586392),
('wellness','planner-2027-wellness-78','pilates-princess-20','pilates princess 20','originals/recovered-lab/b4505b3b39070cfe415a5e3168a5f9793eaf3d258c9fd9bfb668cc32efbaacd0.png','b4505b3b39070cfe415a5e3168a5f9793eaf3d258c9fd9bfb668cc32efbaacd0',240754),
('wellness','planner-2027-wellness-79','skincare-esthetician-esthetician-facial','Esthetician Facial','originals/catalog/skincare-esthetician-esthetician-facial.png','9635a582b1c3c407e49bc3d7bf0f465387058a488b43739693d3d7f16378b738',1366853),
('wellness','planner-2027-wellness-80','skincare-esthetician-esthetician-serum','Esthetician Serum','originals/catalog/skincare-esthetician-esthetician-serum.png','591215c66210db1ac353ff1b35c2bf864599f80d116d455baa39e10fe9a9d748',1353001),
('wellness','planner-2027-wellness-81','studio-f172cbcd-ed11-4aef-83d8-2a942c7a3184','sunset balcony chair','originals/catalog/studio-f172cbcd-ed11-4aef-83d8-2a942c7a3184.png','50e36cbb6f364b2c1f8e288816cd8f24466fcca190e9c085efd40fdc4552ac43',2078171),
('wellness','planner-2027-wellness-82','pp-76bd2d0fc7ff','blue butterfly','originals/catalog/creator-eb120582-7d8f-4934-8a5b-0e94afb972a0.png','49a1688bf9781cc2461be7c2af0f896549b82f34ff0601b7806803a918da1957',1110279),
('wellness','planner-2027-wellness-83','pp-c5a376efb84b','blue tulip','originals/catalog/creator-b6da51cc-79fa-4d53-89ec-1e4589ccce56.png','f078f60768755020812a71de4ef0061560b948c8fc8e5999d6af5e6761ae089f',667582),
('wellness','planner-2027-wellness-84','tropical-fruit-dragon-fruit','Dragon Fruit','originals/catalog/tropical-fruit-dragon-fruit.png','11931e478cdcb18e5e5c7dab9a3485d96b9eae311679c23987d18294af8e2f2b',2166033),
('wellness','planner-2027-wellness-85','studio-5a7be351-f4b0-4bc2-8bb1-2ea979bf50d6','matcha and open book','originals/catalog/studio-5a7be351-f4b0-4bc2-8bb1-2ea979bf50d6.png','c83845089385c8c3f777da66399f73de2c24db2baf440993be3b21b6a9554148',2242807),
('creative','planner-2027-creative-31','creator-camera-girl','Camera Girl','originals/catalog/creator-camera-girl.png','bc841824e7bedd05e757d830ce64c44cdbb0c39195e4625198ab3606de6a0f2d',106783),
('creative','planner-2027-creative-32','20261130-content-creator-camera-desk','Content Creator Camera Desk','originals/catalog/20261130-content-creator-camera-desk.png','dc33de0fac60a6d1774fe8578d007778bfb1dad3e7f10f1ab4f16787bb4f2d71',1799941),
('creative','planner-2027-creative-33','20261128-creator-daydreaming-designer','Daydreaming Designer','originals/catalog/20261128-creator-daydreaming-designer.png','c03ee6eca917eae623fa4c90493bee86638926e07e9be3127c0341fa25f98a5b',2018383),
('creative','planner-2027-creative-34','20261130-cozy-pink-laptop-workspace','Cozy Pink Laptop Workspace','originals/catalog/20261130-cozy-pink-laptop-workspace.png','3ca8f7ffe37fefdf3534cfac59e5e4956fc9a241b88a6534a17df08d4192af46',1881874),
('creative','planner-2027-creative-35','creator-podcast-microphone','Podcast Microphone','originals/catalog/creator-podcast-microphone.png','3e70c4bb61363a137761174d98d5a1318f16f31e8eec5db4c7b0b60889e6217e',86363),
('creative','planner-2027-creative-36','20261128-creator-scrapbook-girl','Scrapbook Girl','originals/catalog/20261128-creator-scrapbook-girl.png','b651c196dbcd9ea52f012d20ae7fee76011d2a0fa49e8d484ad5b8f10239926f',2120597),
('creative','planner-2027-creative-37','20261130-pastel-camera-setup','Pastel Camera Setup','originals/catalog/20261130-pastel-camera-setup.png','2af14c492512ad1446b1e392e04494b169343aaa80afc2149222313de19c37f3',1755765),
('creative','planner-2027-creative-38','creative-service-pros-graphic-designer','Graphic Designer','originals/catalog/creative-service-pros-graphic-designer.png','b0e28a745faf26d80c8fc76495b9a157aeaf33456b463858e77415ece7efd478',1678896),
('creative','planner-2027-creative-39','creative-service-pros-web-designer','Web Designer','originals/catalog/creative-service-pros-web-designer.png','a1d0da634d9f0f7c726ee6c1e390a63b0379828bdd397cf267d5926d1dea6e54',1496140),
('creative','planner-2027-creative-40','functional-planning-focus-headphones','Focus headphones','originals/catalog/functional-planning-focus-headphones.png','6736ee8980e5153944200d67ee59c573069e2b4c6768be37ee7e4b74ed6520b2',1707405),
('creative','planner-2027-creative-41','20261128-creator-clay-craft-girl','Clay Craft Girl','originals/catalog/20261128-creator-clay-craft-girl.png','c8b68f926bd7c44b0f7d3e755ee139b96c26e5314ca000b0ab0c0955f2328ed2',1530361),
('creative','planner-2027-creative-42','20261128-creator-create-lettering-girl','Create Lettering Girl','originals/catalog/20261128-creator-create-lettering-girl.png','bf3fbe23c2a60aa816ddb93154554ad1ea1f40480f3fe0b3f14948e9260e2cda',1875695),
('creative','planner-2027-creative-43','20261128-creator-heart-canvas-artist','Heart Canvas Artist','originals/catalog/20261128-creator-heart-canvas-artist.png','34fd0d63854b266d6b584d54e9d653fe334831e2b034d5bab46a44643e07a900',2173279),
('creative','planner-2027-creative-44','20261130-pastel-creative-tablet','Pastel Creative Tablet','originals/catalog/20261130-pastel-creative-tablet.png','515c4b1caf7448c322122610b08b25c490e854b61135f69ad05b0d97c75f8ae6',1537606),
('creative','planner-2027-creative-45','20261130-pastel-social-media-phone','Pastel Social Media Phone','originals/catalog/20261130-pastel-social-media-phone.png','0f2938b72c86e2389088852da34e0fb2aa0bfe82cd1a2116891dc290867ee37e',1347665),
('creative','planner-2027-creative-46','20261130-ring-light-and-latte','Ring Light And Latte','originals/catalog/20261130-ring-light-and-latte.png','af085d54329edc446dd94db1d36b80c50debab3e37eae2ad38556264c286b402',1325911),
('creative','planner-2027-creative-47','20261130-rose-gold-podcast-setup','Rose Gold Podcast Setup','originals/catalog/20261130-rose-gold-podcast-setup.png','14401f27452ac68fb3703ea9b1dc5fd995097db82b74db3d3daf29e7df9a26e9',2167528),
('creative','planner-2027-creative-48','20261128-creator-retro-photographer','Retro Photographer','originals/catalog/20261128-creator-retro-photographer.png','48dbbe40773a0b2b7094447886bab398b1bb6885a91ba6359d979114ddb38273',1395758),
('creative','planner-2027-creative-49','pp-2d51b919d74a','Cámara lila con perlas','originals/catalog/pp-2d51b919d74a-70f84844f352.png','70f84844f352f6b6bc2bfb97b171c786ae251a404d9e0908bc5c983d0c8bbec7',260144),
('creative','planner-2027-creative-50','creator-lavender-idea','Lavender Idea','originals/catalog/creator-lavender-idea.png','315de954868a8664539c1e64187f2f8672d85f4bc9d724a9d05a11fba3422646',75687),
('creative','planner-2027-creative-51','pp-7e3327294178','Cinta Creative Studio','originals/catalog/pp-7e3327294178-27a2c04b10c9.png','27a2c04b10c9ae4d464b5b8193b23422005e1b21538ff4e81af36dfa01c24d4c',910161),
('creative','planner-2027-creative-52','pp-f5bab5efda9e','Clip cromado','originals/catalog/pp-f5bab5efda9e-cbc06e435817.png','cbc06e435817ef9a32f5e1189c4a3b84487f152909808c50dacc25da8ce8fa54',668889),
('creative','planner-2027-creative-53','pp-f91e09dafa03','fountain pen','originals/catalog/creator-e284bda2-40f3-4347-8eaf-4402d87b35d5.png','543b4bd2b812b9244a5e80d66573eeed55f44c8e0affc01e12be87d8eacb6dba',429884),
('creative','planner-2027-creative-54','pp-3dd164a23a4c','good ideas ticket','originals/catalog/creator-b4b83470-5a0b-41ca-9d54-6fc08498e01b.png','be46bba40783d65d37cae0d94709a07d212b493de4fe172311da537b1b2b9af7',789046),
('creative','planner-2027-creative-55','pp-704767491d81','ideas notebook','originals/catalog/creator-7e5747db-8de5-4c3e-b993-c62c7c0cfcf5.png','637568289b6074916a6c8d3f4b070bf92bd5e9bc1f9c1c09ee1eb1d363bf5603',1256348),
('creative','planner-2027-creative-56','pp-883dda278ffc','vintage scissors','originals/catalog/creator-b0fdfaf2-58c2-4f3e-833f-ba79c25e2f0a.png','867ed8c753cb550a99fb1696f114645a5886f0d9ec346cc5ef6a35246af81dd7',536602),
('creative','planner-2027-creative-57','pp-f868b7f1c62f','yellow pencil','originals/catalog/creator-bd82e66c-5f25-4acf-867a-89b055054dae.png','7d3739b4ca7fe113a6f65a0c1f24f43999f087bb9caafb71793c2be0b68adecb',427139),
('creative','planner-2027-creative-58','pp-160e41c26357','yellow striped washi','originals/catalog/creator-ada4d951-084c-45dc-9e91-aee8cd7b183d.png','efeeafe9eb0700c90e80a2d74204597fb00fec1e9e80076e99a9b9f7e518e8b6',529939),
('creative','planner-2027-creative-59','pp-a188c553a2c2','blue checker tape','originals/catalog/creator-641f5637-44cf-4b79-8b25-0df7a1f9dab5.png','ea1e52973d2b18217945e4af1f9f90f872a944d962cb155cee9b8c831bc27ad7',230838),
('creative','planner-2027-creative-60','pp-30ebc0083fac','star wax seal','originals/catalog/creator-76e23096-acf1-4a63-ac9c-6d79ee941b06.png','7f851a5b76159a06d0d3554d9bc05e8e39c580690e573fe2565578ba9eefb94a',1361504),
('creative','planner-2027-creative-61','20261128-creator-creative-desk-girl','Creative Desk Girl','originals/catalog/20261128-creator-creative-desk-girl.png','a0fe5441c5619c63bfe76a1fc6040fba84f8b1b1a2b6b73fabcceebb9c6d7c39',1944210),
('creative','planner-2027-creative-62','20261130-pastel-podcast-studio','Pastel Podcast Studio','originals/catalog/20261130-pastel-podcast-studio.png','0ebe67abe3317e2c82694c0cf83c063d191d741eca1906919cecf5cee6cdfd2b',1848202),
('creative','planner-2027-creative-63','20261130-pink-tablet-workspace','Pink Tablet Workspace','originals/catalog/20261130-pink-tablet-workspace.png','03c1adea0dc4a51662bd867aa407f4e5cde16780fd1e55a4d6ac282edb739cf1',1943434),
('creative','planner-2027-creative-64','20261128-creator-electric-guitar-girl','Electric Guitar Girl','originals/catalog/20261128-creator-electric-guitar-girl.png','90847a20c5a6259f52cf370f98c828257d8a063e3791e26a6313181c2d018d4a',1718961),
('creative','planner-2027-creative-65','creator-blue-pencil-girl','Blue Pencil Girl','originals/catalog/creator-blue-pencil-girl.png','a1d22de3e0642a5391d1d4dff956093b4cf891d46db985e5e3f76265b5a97f26',109262),
('creative','planner-2027-creative-66','creator-yellow-pencil-girl','Yellow Pencil Girl','originals/catalog/creator-yellow-pencil-girl.png','371efe777dd9fb7af16dff44ab7146521ad606a350ea024636df16162bcfc33a',127210),
('creative','planner-2027-creative-67','pp-14aea209b820','retro camera','originals/catalog/creator-139fedc7-03c2-47e2-becb-afd96bc6e037.png','cd86e7f191f224c70791648c57ed2bbe9c35cde09cfc2df44bb29c307ed9098b',1144204),
('creative','planner-2027-creative-68','pp-10c057a98c49','Audífonos marfil con lazo','originals/catalog/pp-10c057a98c49-ce5e76a86f29.png','ce5e76a86f292f442afc9f9fe3c85fdc8f293f7681472410c68dbf48c7cb218f',235781),
('creative','planner-2027-creative-69','functional-planning-focus-desk-lamp','Focus desk lamp','originals/catalog/functional-planning-focus-desk-lamp.png','92f6b8c75845fbf3ecf980909e7bbcab3f8a5afb73bfe52cdb0074316a209e25',1811487),
('creative','planner-2027-creative-70','functional-planning-desktop-organizer-tray','Desktop organizer tray','originals/catalog/functional-planning-desktop-organizer-tray.png','a9cf4f78a62adea5c279e4196d6ab591bc5c940df323960889d54e260380c718',2209246),
('creative','planner-2027-creative-71','20261130-pastel-laptop-workspace','Pastel Laptop Workspace','originals/catalog/20261130-pastel-laptop-workspace.png','5a6fb0003207d01447eed80636a35c01c727fdea1895adcf53a67daf85d1652e',1615137),
('creative','planner-2027-creative-72','creator-pink-pencil-girl','Pink Pencil Girl','originals/catalog/creator-pink-pencil-girl.png','cc9cee51bea7c2d143991497d51bfb91c01dd3e8c05c6e65c99cb0fd25cc4952',126342),
('creative','planner-2027-creative-73','creator-hello-creative-girl','Hello, Creative Girl','originals/catalog/creator-hello-creative-girl.png','c974b83c387d0f04b6f8d75555a52651c438332972a871868c1171a1c53c5741',67348),
('creative','planner-2027-creative-74','20261128-creator-cozy-laptop-girl','Cozy Laptop Girl','originals/catalog/20261128-creator-cozy-laptop-girl.png','1f91fcbbaa28bf66dc583b12b087b1f17de9e55986ebf66f1ad32db4652957bb',1891547),
('creative','planner-2027-creative-75','20261130-charm-pearl-bow-star','20261130 charm pearl bow star','originals/catalog/20261130-charm-pearl-bow-star.png','35485d7c8b143d9f49a71235a3c0a27d14f367ae5de563da0c6a20c6a99b1ad4',1618685),
('creative','planner-2027-creative-76','20261130-charm-lavender-smiley-heart','20261130 charm lavender smiley heart','originals/catalog/20261130-charm-lavender-smiley-heart.png','654021747ec3fa38831c399e3030df8c2e6f10ed441dfdb540ed3cf9b3337351',1547788),
('creative','planner-2027-creative-77','creator-little-rocket','Little Rocket','originals/catalog/creator-little-rocket.png','53e68b44ccf8541ff130a32c8acb7e0ebf241824cf6e572ad2a9720d78cd36fc',71482),
('creative','planner-2027-creative-78','pp-5dd25c97b65e','spark matchbox','originals/catalog/creator-f494625f-abcf-4006-ab55-2dbce1396871.png','295c02b8c3192d45ffa5d8c53a1c641b0b29095f2f18133a209f6084ccd0a554',951720),
('creative','planner-2027-creative-79','diverse-lifestyle-vitiligo-artist','Vitiligo Artist','originals/catalog/diverse-lifestyle-vitiligo-artist.png','ad764799029189195f955fb1bb93ee5c924ee5c32848ce55eceebc160dba4cc2',1722808),
('creative','planner-2027-creative-80','pp-faa691628bc9','Estrella azul iridiscente','originals/catalog/pp-faa691628bc9-d52e7358f05d.png','d52e7358f05d49534f14161c181933ae4a1fa99b4afc0a38f094d30f65896835',511987),
('money','planner-2027-money-33','small-business-orders-checked-invoice-stack','Checked invoice stack','originals/catalog/small-business-orders-checked-invoice-stack.png','0b3b75b30f748513ed81e7222043ce12940fbd677ac3699813dcafb73b31495e',1743763),
('money','planner-2027-money-34','small-business-orders-completed-order-phone','Completed order phone','originals/catalog/small-business-orders-completed-order-phone.png','f6bd97899549f1b8343def6d8edd591e711834e6adf72834aac8e66a06cbc7f9',1922441),
('money','planner-2027-money-35','small-business-orders-new-order-bell','New order bell','originals/catalog/small-business-orders-new-order-bell.png','edb3335d6a75ce9a6c6cacedfef7b8c9c5614328651e78866dfa6e2e3dc03287',2019994),
('money','planner-2027-money-36','small-business-orders-restock-product-crate','Restock product crate','originals/catalog/small-business-orders-restock-product-crate.png','1b8a10e74a85c15fa0b9662c085f215657789c4224386b78227c089671c792e7',2157899),
('money','planner-2027-money-37','business-leaders-financial-advisor','Financial Advisor','originals/catalog/business-leaders-financial-advisor.png','f59419f46fb43d4ab0fd9175b8f0336f6f0b4fe508b6ad4287fe140f38938776',1388876),
('money','planner-2027-money-38','business-leaders-male-accountant','Male Accountant','originals/catalog/business-leaders-male-accountant.png','8e0d1d1b2205e7571dc2ab8e378ffb6ab29907e2f2cf771d277fcd30b8b6b068',1611063),
('money','planner-2027-money-39','business-leaders-ecommerce-owner','Ecommerce Owner','originals/catalog/business-leaders-ecommerce-owner.png','2226ca0657ad39af6ac57f5f4e3e21d5a9674735f26eb13cbb998851f8bf0014',1588086),
('money','planner-2027-money-40','business-leaders-latina-owner-clipboard','Latina Owner Clipboard','originals/catalog/business-leaders-latina-owner-clipboard.png','75a2cb0856e6a80a25a19b5fa474281422c8b85ebbf6feee077264313f0f2266',1436309),
('money','planner-2027-money-41','business-leaders-business-coach','Business Coach','originals/catalog/business-leaders-business-coach.png','6023690a561c4926b526a7091e47389a49729a7b1b551f576c61871993099f81',1430948),
('money','planner-2027-money-42','pp-03013e0762a1','Libreta de ideas lila','originals/catalog/pp-03013e0762a1-5a03b13188de.png','5a03b13188decd2b3927b87f73b0b3325ef5457cdab746acc1c7750e270e55dc',1461433),
('money','planner-2027-money-43','small-business-orders-blank-shipping-label-roll','Blank shipping label roll','originals/catalog/small-business-orders-blank-shipping-label-roll.png','6e6b2c4b3944d439ed8bb1375a2cb5ddfb609c33b9c4a0af0f28c9b849094ae4',2029472),
('money','planner-2027-money-44','small-business-orders-digital-parcel-scale','Digital parcel scale','originals/catalog/small-business-orders-digital-parcel-scale.png','e55b59310dd3efe224b5f8d2441412bd524fef0760e0504c70fd9879cc8420e8',1790912),
('money','planner-2027-money-45','small-business-orders-packing-workstation','Packing workstation','originals/catalog/small-business-orders-packing-workstation.png','603d8856cc9c7694fa15f44885cdd2c6c92aec327fb3663b25819f445abfb64b',2449675),
('money','planner-2027-money-46','small-business-orders-thermal-label-printer','Thermal label printer','originals/catalog/small-business-orders-thermal-label-printer.png','b4dd5bd68ce01ca86b586261f8774e6bee56afb05369649f6d775d720af868a9',1977538),
('money','planner-2027-money-47','small-business-orders-thank-you-insert-card','Thank you insert card','originals/catalog/small-business-orders-thank-you-insert-card.png','f0cee42a45da3742bf77a623369923de8d7261d96b1483fc1a60be84104fcfb7',2205559),
('money','planner-2027-money-48','business-leaders-boutique-owner','Boutique Owner','originals/catalog/business-leaders-boutique-owner.png','df8da47d52004125eae0cef74e17d318cf5b615dec86e965d5e675785e4fa73d',1824941),
('money','planner-2027-money-49','avatar-founder-laptop','Founder with Laptop','originals/catalog/avatar-founder-laptop.png','8768531c58d6a0074cec843a7284639e6ef9915b57bdd70922c16e8e22018242',1041815),
('money','planner-2027-money-50','business-leaders-team-manager','Team Manager','originals/catalog/business-leaders-team-manager.png','451e209c8d51592d1a32f5dead92cc425a4407b2bc1b0ee5eaa81de4d39cc73f',1488780),
('money','planner-2027-money-51','creator-pink-goal','Pink Goal','originals/catalog/creator-pink-goal.png','b6b84f95693c3098292275c6d5abaa29efa1f523aa77eb282fc707f713680643',115078),
('money','planner-2027-money-52','creator-pink-checklist','Pink Checklist','originals/catalog/creator-pink-checklist.png','54d12ba2edafe2f0ce744f478442ee6c92976abf55ae01aff0b34b5a4cbaa865',70591),
('money','planner-2027-money-53','pp-e4b90a4794aa','Cinta Make It Happen','originals/catalog/pp-e4b90a4794aa-bf1a7ba9cbfa.png','bf1a7ba9cbfaf2ee9b698511b34edc3a1dc834a983f78fe132b604410e530f29',924484),
('money','planner-2027-money-54','pp-b244c1f932b9','MORE COURAGE LESS DOUBT','originals/catalog/pp-b244c1f932b9-42b38092d5c9.png','42b38092d5c9f7e57a99efb62bd7da503e98273d8e3cf12c6109f168f25fa498',2078305),
('money','planner-2027-money-55','pp-f95585b37830','Lazo de terciopelo burgundy','originals/catalog/pp-f95585b37830-fcfb70d84e71.png','fcfb70d84e71a60bb6e49c6a7ebb796a49d3f245de81d39f04e23f26f7c1aa7f',474086),
('money','planner-2027-money-56','pp-b1309f420ad0','Estrella de satén champagne','originals/catalog/pp-b1309f420ad0-f7d49a7833ab.png','f7d49a7833ab5e9f6271f4ff46d4bb1bad50bd5d010cb9e9e4c90cf7b816d760',1729427),
('money','planner-2027-money-57','pp-0671dbd12b53','lucky horseshoe','originals/catalog/creator-e72855fb-cc17-4ca8-a392-74a13279358a.png','4b572250a9492c108c38c2d8c861824171e04a3fbe3725ea56c858cc5104d56d',1149855),
('money','planner-2027-money-58','pp-3ccf6a34df59','made with care seal','originals/catalog/creator-89933187-b0bb-4eed-a487-e1586f44b49a.png','b1621304135994ab706958d2d07eee8e16c584576f75492ee48a45e92bfa55f4',1186970),
('money','planner-2027-money-59','20261130-charm-heart-lock','20261130 charm heart lock','originals/catalog/20261130-charm-heart-lock.png','ae3a9d7a2715234f756327c6af1c5ed4f294d872d67846dbf7b3b7e702aaa13c',1664069),
('money','planner-2027-money-60','20261130-charm-quilted-handbag','20261130 charm quilted handbag','originals/catalog/20261130-charm-quilted-handbag.png','fa6eabffabf2d724266df9cbf265d09fc7becc8ce937ef8c4b96800ba5dc6dd7',1203271),
('money','planner-2027-money-61','20261130-charm-rhinestone-lock','20261130 charm rhinestone lock','originals/catalog/20261130-charm-rhinestone-lock.png','da27348588595e129ac888e65b668aeec463d6dd5f512c1001696e6ade1a0fbd',1668608),
('money','planner-2027-money-62','20261130-pastel-productivity-planner','Pastel Productivity Planner','originals/catalog/20261130-pastel-productivity-planner.png','9707cc55d61005e38ef23f14ef03c6d5e60b3635f919dd19483d9e11eea4c4ac',1810076),
('money','planner-2027-money-63','business-leaders-broker-keys','Broker Keys','originals/catalog/business-leaders-broker-keys.png','796ba7399f14680eedd29294639113575d82fab1c559f74132d37a36bd39b8ef',1354904),
('money','planner-2027-money-64','business-leaders-senior-woman-consultant','Senior Woman Consultant','originals/catalog/business-leaders-senior-woman-consultant.png','507e88888adfd8d923ed02f52d1c5606a1fcacc7f049c2ff908c2507c87ed64e',1409026),
('money','planner-2027-money-65','business-leaders-tech-founder','Tech Founder','originals/catalog/business-leaders-tech-founder.png','86f0197f7894b044273add379941676b53808a689d08a8d1ea4b3cb0d61e327d',1251550),
('money','planner-2027-money-66','business-leaders-young-founder-coffee-laptop','Young Founder Coffee Laptop','originals/catalog/business-leaders-young-founder-coffee-laptop.png','01b6b98f5b29345d922131fd66b465abb7df75893a0245ba0282c54c335b733a',1663506),
('money','planner-2027-money-67','business-leaders-female-attorney','Female Attorney','originals/catalog/business-leaders-female-attorney.png','1dc1699014183fc2e833161350f35c4dd7721944daad9f4d18dbc7ba54661c20',1207820),
('money','planner-2027-money-68','small-business-orders-kraft-gift-shipping-box','Kraft gift shipping box','originals/catalog/small-business-orders-kraft-gift-shipping-box.png','25730da21b9d4d8acf4085eaa0ebbd0dc2ae75ecd648d482e6f6fb99cddac134',2412261),
('money','planner-2027-money-69','small-business-orders-packing-tape-dispenser','Packing tape dispenser','originals/catalog/small-business-orders-packing-tape-dispenser.png','038ba46fd4ce8e3e2d5cf07fb0e6e25da21fcdc0f49d91bfff97ecc1a2f8dc50',2349917),
('money','planner-2027-money-70','small-business-orders-small-business-unboxing','Small business unboxing','originals/catalog/small-business-orders-small-business-unboxing.png','3f3b7537290736ea72b9854db972b5fb28fcdc02147d805757127d3729e6ef81',2650419),
('money','planner-2027-money-71','20261130-pastel-packaging-station','Pastel Packaging Station','originals/catalog/20261130-pastel-packaging-station.png','62a6cbe9d3216f86c48d66480e4b6a81d9614abb4407aac5e35949036cb5aeb0',1793990),
('money','planner-2027-money-72','functional-planning-reward-star-jar','Reward star jar','originals/catalog/functional-planning-reward-star-jar.png','507e6fafd5ee4838785e39dc4f724302b6d2bd737901bc4928a95ece09e82013',1696107),
('money','planner-2027-money-73','business-leaders-asian-founder-tablet','Asian Founder Tablet','originals/catalog/business-leaders-asian-founder-tablet.png','17301576b1a15f756b9998759f85f7ea6014ce7ae7b3b2be06bdab51ec0b7308',1529190),
('money','planner-2027-money-74','business-leaders-coffee-shop-owner','Coffee Shop Owner','originals/catalog/business-leaders-coffee-shop-owner.png','04573535d6516365343507eb0d6d57640bfd337d3b4df6d6fa644fb0f3483e07',1528920),
('money','planner-2027-money-75','business-leaders-event-company-founder','Event Company Founder','originals/catalog/business-leaders-event-company-founder.png','ea66fc3a778456b5aa0759dd12c42365ca531ece3677fee1c968d947d88e57f5',1349207),
('money','planner-2027-money-76','business-leaders-studio-photographer-owner','Studio Photographer Owner','originals/catalog/business-leaders-studio-photographer-owner.png','7d043d9174510545a08d39fc37fb157ef75d2d9de51fdec87c88567b3e8592a9',1462427),
('money','planner-2027-money-77','business-leaders-restaurant-owner','Restaurant Owner','originals/catalog/business-leaders-restaurant-owner.png','d5e5f02521c3423105160b787c19ad9b80751fca598e9f96a267d24ead9a09a3',1425795),
('money','planner-2027-money-78','small-business-orders-qr-insert-card','Qr insert card','originals/catalog/small-business-orders-qr-insert-card.png','ffbff087b4b446ca200f0dced17e71bbba1e075daa5985f11d22df1b3bd9e5b1',2279575),
('money','planner-2027-money-79','small-business-orders-sealed-tissue-package','Sealed tissue package','originals/catalog/small-business-orders-sealed-tissue-package.png','86e3b8c75379735a33a9a0e0c63378fae7246dd2f52890ddc55846967257ae09',2321471),
('money','planner-2027-money-80','small-business-orders-hands-sealing-package','Hands sealing package','originals/catalog/small-business-orders-hands-sealing-package.png','cc768acc6eae8bb6c5caa733a33d65166e2ea4558d28bfb2a8609e526869bd48',2554037),
('money','planner-2027-money-81','pp-b986ea1854b1','star charm','originals/catalog/creator-536dff51-1c50-4cf1-ab13-0365ef34da31.png','4d5817251592841958962516be8c5b588ec018b1dad1d6e0000f0d000169f1a5',877878),
('money','planner-2027-money-82','20261130-charm-pearl-heart-locket','20261130 charm pearl heart locket','originals/catalog/20261130-charm-pearl-heart-locket.png','e587e6904374464a3e8bdd1c1550729e37a9acb3d22f557b50d61f8e0758c9ba',1910190);
CREATE OR REPLACE FUNCTION public.pp_planner_included_verified(p_edition text, p_version text)
 RETURNS TABLE(asset_id text, title text, key text, bytes integer, sha256 text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 SELECT a.asset_id,a.title,r.r2_key,a.bytes,a.sha256
 FROM public.pp_planner_included_artwork a
 JOIN public.stickers s ON s.slug=a.asset_id AND s.storage_path='catalog/'||a.asset_id||'.png' AND s.status<>'archived'
 JOIN public.collections c ON c.id=s.collection_id AND c.slug='planner-2027-'||a.edition
 JOIN public.pop_peel_r2_objects r ON r.bucket_id='pop-peel-originals' AND r.object_path=s.storage_path
 WHERE a.edition=p_edition AND a.version=p_version AND r.r2_key='originals/catalog/'||a.asset_id||'.png'
 AND r.status='verified' AND r.verified_at IS NOT NULL AND r.mime_type='image/png' AND r.sha256=a.sha256 AND r.source_bytes=a.bytes
 UNION ALL
 SELECT b.asset_id,b.title,r.r2_key,b.bytes,b.sha256
 FROM public.pp_planner_catalog_bonus b
 JOIN public.shop_catalog s ON s.public_id=b.public_id
 JOIN public.pop_peel_r2_objects r ON r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals'
 WHERE b.edition=p_edition AND p_version='2027.1' AND r.r2_key=b.r2_key
 AND r.status='verified' AND r.verified_at IS NOT NULL AND r.mime_type='image/png' AND r.sha256=b.sha256 AND r.source_bytes=b.bytes
$function$;
CREATE OR REPLACE FUNCTION public.pp_planner_included_stickers(p_token text, p_edition text, p_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE v_grant uuid; v_items jsonb; v_expected integer;
BEGIN
 v_grant:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_grant IS NULL THEN RETURN NULL; END IF;
 v_expected:=CASE p_edition WHEN 'everyday' THEN 80 WHEN 'wellness' THEN 85 WHEN 'creative' THEN 80 WHEN 'money' THEN 82 END;
 SELECT jsonb_agg(jsonb_build_object('id',v.asset_id,'title',v.title) ORDER BY v.asset_id COLLATE "C") INTO v_items
 FROM public.pp_planner_included_verified(p_edition,p_version) v;
 IF jsonb_array_length(v_items) IS DISTINCT FROM v_expected THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('items',v_items);
END $function$;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_claim(p_token text, p_edition text, p_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_order uuid; v_expected integer; v_count integer; v_grant uuid;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
  v_expected:=CASE p_edition WHEN 'everyday' THEN 80 WHEN 'wellness' THEN 85 WHEN 'creative' THEN 80 WHEN 'money' THEN 82 ELSE NULL END;
  IF v_expected IS NULL THEN RETURN NULL; END IF;
  -- An already authorized device or Studio workspace has its own token hash.
  -- Do not confuse that credential with the original purchase proof.
  v_grant:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF v_grant IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.pp_planner_engine_grants g WHERE g.id=v_grant
    AND (g.admin_subject IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.pp_planner_order_versions v
      WHERE v.order_id=g.order_id AND v.edition=g.edition AND v.version=g.version))
  ) THEN
    SELECT count(*) INTO v_count FROM public.pp_planner_included_verified(p_edition,p_version);
    IF v_count<>v_expected THEN RETURN NULL; END IF;
    RETURN public.pp_planner_engine_read(p_token,p_edition,p_version);
  END IF;
  SELECT o.id INTO v_order
  FROM public.orders o
  JOIN public.shop_checkout_attempts a ON a.order_id=o.id
  JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=p_edition
  JOIN public.pp_planner_order_versions v ON v.order_id=p.order_id AND v.edition=p.edition AND v.version=p_version
  WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
   AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id)) AND a.access_revoked_at IS NULL
   AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
   AND p.format='full'
  FOR SHARE OF o,a,p,v;
  IF v_order IS NULL THEN RETURN NULL; END IF;
  -- A revoked grant must never be re-created, even by a currently paid order.
  IF EXISTS(SELECT 1 FROM public.pp_planner_engine_grants g WHERE g.order_id=v_order AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NOT NULL) THEN RETURN NULL; END IF;
  SELECT count(*) INTO v_count FROM public.pp_planner_included_verified(p_edition,p_version);
  IF v_count<>v_expected THEN RETURN NULL; END IF;
  INSERT INTO public.pp_planner_engine_grants(order_id,edition,version)
   VALUES(v_order,p_edition,p_version)
   ON CONFLICT(order_id,edition,version) DO NOTHING;
  -- Re-check entitlement, including a concurrent revocation, through the canonical read.
  RETURN public.pp_planner_engine_read(p_token,p_edition,p_version);
 END $function$;
DO $qa$ DECLARE e text; n integer; BEGIN FOR e,n IN SELECT * FROM (VALUES ('everyday',80),('wellness',85),('creative',80),('money',82)) AS x(edition,total) LOOP IF (SELECT count(*) FROM public.pp_planner_included_verified(e,'2027.1'))<>n THEN RAISE EXCEPTION 'Incomplete edition %',e; END IF; END LOOP; END $qa$;
COMMIT;
