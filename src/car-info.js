// The garage's car card (Martin, 20 Dec 2026: "the figures of every car and two or three sentences of its history").
// Power, torque, weight and drive come from CAR_SPECS (vehicle.js), so the card always says what the game drives. Here is what
// the game does not need: the real car's year, engine, size, 0-100 km/h and top speed, and its story. A figure nobody
// published (most rally cars' top speed) is left out and its cell is not drawn: never fill one with a guess.
//   year, engine [ et, en ], size [ length, width ] mm, acc s, top km/h, story [ et, en ]
//   kw: the maker's own figure where it is not hp x 0.7355; nm: 0 hides the torque (the game's curve is an estimate)
// The F40's and the Ioniq's size are the factory car's, without Liberty Walk's and the NPX1's wider parts.
export const CAR_INFO = {
	rally: { year: 1998, engine: [ '2,2 l turbo-boxer', '2.2 l turbo flat-four' ], size: [ 4365, 1770 ], acc: 4.7, top: 248, story: [
		'Subaru tähistas 22B-ga oma 40. sünnipäeva ja kolmandat järjestikust ralli MM-i tootjate tiitlit. Laia kere eeskuju oli WRC-auto. Jaapanis müüdi 400 autot, kokku tehti neid 424.',
		'Subaru built the 22B for its 40th birthday and its third world rally manufacturers\' title in a row. The wide body follows the WRC car. Japan got 400 of them, 424 were made in all.' ] },
	touring: { year: 1995, engine: [ '2,3 l turbo, 5 silindrit', '2.3 l turbo five-cylinder' ], size: [ 4710, 1760 ], acc: 6.9, top: 245, story: [
		'T-5R oli piiratud seeria, mille mootorit ja käigukasti aitas häälestada Porsche. Aasta varem üllatas Volvo kõiki ja sõitis Briti turismiautode sarjas universaaliga. Kreemikollasest T-5R-ist sai kultusauto.',
		'The T-5R was a limited run, its engine and gearbox tuned with help from Porsche. A year earlier Volvo had surprised everyone by racing an estate in the British Touring Car Championship. The cream yellow T-5R became a cult car.' ] },
	coupe: { year: 1986, engine: [ '2,3 l, 4 silindrit', '2.3 l four-cylinder' ], size: [ 4345, 1680 ], acc: 6.9, top: 230, story: [
		'Esimene M3 sündis selleks, et BMW pääseks Grupp A ringrajasõitu: võistlusloa jaoks tuli teha 5000 tänavaautot. 1987. aastal võitis Roberto Ravaglia sellega turismiautode maailmameistritiitli.',
		'The first M3 was born to get BMW into Group A racing: the rules asked for 5,000 road cars. In 1987 Roberto Ravaglia won the World Touring Car Championship in one.' ] },
	sierra: { year: 1987, engine: [ '2,0 l Cosworthi turbo', '2.0 l Cosworth turbo' ], size: [ 4460, 1730 ], acc: 6.2, top: 248, story: [
		'Ford tahtis ringrajal võita ja lasi Tickfordil 500 Sierrat ümber ehitada, just nii palju kui reeglid nõudsid. Suurem turbo ja vahejahuti olid mõeldud võistlusautole. Sealt tuli ka nimi RS500.',
		'Ford wanted to win on the track and had Tickford rebuild 500 Sierras, exactly what the rules asked for. The bigger turbo and intercooler were meant for the race car. That is where the name RS500 comes from.' ] },
	porsche: { year: 1975, engine: [ '3,0 l turbo, 6-silindriline bokser', '3.0 l turbo flat-six' ], size: [ 4291, 1775 ], acc: 5.5, top: 250, story: [
		'Porsche esimene turbomootoriga tänavaauto. Turbotehnika tuli Can-Ami sarja võidusõiduautodest. Hiline ja järsk turbo ning taga istuv mootor andsid talle hüüdnime Widowmaker ehk lesetegija.',
		'Porsche\'s first turbocharged road car. The turbo know-how came from its Can-Am racers. Late, sudden boost and an engine behind the rear axle earned it the nickname Widowmaker.' ] },
	evo: { year: 1999, engine: [ '2,0 l turbo', '2.0 l turbo' ], size: [ 4350, 1770 ], acc: 4.9, top: 240, story: [
		'Tommi Mäkinen võitis Mitsubishiga neli ralli MM-tiitlit järjest, 1996 kuni 1999. Selle auks tehti eriseeria: madalam vedrustus, kiiremini reageeriv turbo ja esiosa, mis meenutab tema ralliautot.',
		'Tommi Mäkinen won four world rally titles in a row with Mitsubishi, 1996 to 1999. This special edition marked it: lower suspension, a quicker turbo and a nose that recalls his rally car.' ] },
	zx: { year: 1989, engine: [ '3,0 l kahe turboga V6', '3.0 l twin-turbo V6' ], size: [ 4310, 1790 ], acc: 5.9, top: 250, story: [
		'Neljas Z-auto tuli 20 aastat pärast esimest. Selle 280 hobujõust sai Jaapani tootjate vaikne kokkulepe: aastaid ei kirjutanud keegi paberile rohkem. 1994. aastal võitis 300ZX Daytona 24 tunni sõidu.',
		'The fourth Z car came 20 years after the first. Its 280 PS turned into a quiet agreement among Japanese makers: for years nobody put more on paper. In 1994 a 300ZX won the Daytona 24 Hours.' ] },
	celica: { year: 1992, engine: [ '2,0 l turbo', '2.0 l turbo' ], size: [ 4410, 1745 ], story: [
		'Carlos Sainz võitis selle autoga 1992. aastal neli MM-rallit ja oma teise maailmameistritiitli. Järgmisel kahel aastal tulid nii sõitjate kui ka tootjate tiitel. Võistlusloaks tegi Toyota 5000 tänavaautot.',
		'Carlos Sainz won four world rallies and his second world title with this car in 1992. The next two years brought both the drivers\' and the manufacturers\' titles. Toyota built 5,000 road cars to be allowed to enter it.' ] },
	r34: { year: 1999, engine: [ '2,6 l kahe turboga, 6 silindrit', '2.6 l twin-turbo straight-six' ], size: [ 4600, 1785 ], top: 250, story: [
		'Viimane Skyline\'i nime kandev GT-R, müügil 1999 kuni 2002. Paberil oli tal 280 hj, tegelikult rohkem. See auto on Nissani enda sinises, mille nimi on Bayside Blue.',
		'The last GT-R to carry the Skyline name, sold from 1999 to 2002. On paper it had 280 PS, in truth more. This one wears Nissan\'s own blue, called Bayside Blue.' ] },
	gryaris: { year: 2023, engine: [ '1,6 l turbo + elektrimootor', '1.6 l turbo + electric motor' ], size: [ 4225, 1875 ], story: [
		'Toyota auto ralli MM-i hübriidajastule, mis algas 2022. aastal: turbomootorit aitas 100 kW elektrimootor. Kalle Rovanperä võitis sellega maailmameistritiitli nii 2022. kui ka 2023. aastal.',
		'Toyota\'s car for the hybrid era of world rallying, which began in 2022: a 100 kW electric motor helped the turbo engine. Kalle Rovanperä won the world title with it in both 2022 and 2023.' ] },
	f40: { year: 1987, engine: [ '2,9 l kahe turboga V8', '2.9 l twin-turbo V8' ], size: [ 4358, 1970 ], acc: 4.1, top: 324, story: [
		'Ferrari 40. sünnipäeva auto ja viimane mudel, mille Enzo Ferrari ise heaks kiitis. Tippkiirus oli üle 320 km/h. Siinse auto laiendatud kere on Jaapani tuunija Liberty Walki töö.',
		'Ferrari\'s 40th birthday car and the last model Enzo Ferrari approved himself. It could pass 200 mph. The widened body of this one is the work of the Japanese tuner Liberty Walk.' ] },
	golf2: { year: 1992, engine: [ '1,8 l 16V, 4 silindrit', '1.8 l 16V four-cylinder' ], size: [ 4040, 1680 ], acc: 8.5, top: 208, story: [
		'Golf GTI tegi 1976. aastal kiirest luukpärast omaette autoklassi. Teise põlvkonna Golf sai 16 klapiga mootori 1986. aastal. Seda Golfi tehti kokku üle kuue miljoni ja 1992 jäi viimaseks aastaks.',
		'In 1976 the Golf GTI turned the fast hatchback into a class of its own. The second Golf got its 16-valve engine in 1986. More than six million of that Golf were built, and 1992 was the last year.' ] },
	m3e36: { year: 1993, engine: [ '3,0 l, 6 silindrit', '3.0 l straight-six' ], size: [ 4433, 1710 ], acc: 6.0, top: 250, story: [
		'Teine M3 oli esimene, mis sai kuuesilindrilise mootori: 286 hj ilma turbota. Ringrajaauto asemel tegi BMW sellest igapäevase sportauto. Neid müüdi umbes neli korda rohkem kui esimest M3-e.',
		'The second M3 was the first with six cylinders: 286 PS without a turbo. Instead of a road-going racer BMW made it an everyday sports car. It sold about four times as many as the first M3.' ] },
	evo190: { year: 1990, engine: [ '2,5 l 16V, 4 silindrit', '2.5 l 16V four-cylinder' ], size: [ 4543, 1720 ], acc: 7.1, top: 250, story: [
		'Mercedes tegi Evo II selleks, et sama tiib ja kere lubataks DTM-i. Autosid valmis 502, kaks rohkem kui reeglid nõudsid. 1992. aastal võitis Klaus Ludwig sellega DTM-i tiitli.',
		'Mercedes built the Evo II to have its wing and body allowed in the DTM. 502 were made, two more than the rules asked for. In 1992 Klaus Ludwig won the DTM title in one.' ] },
	rs2: { year: 1995, engine: [ '2,2 l turbo, 5 silindrit', '2.2 l turbo five-cylinder' ], size: [ 4510, 1695 ], acc: 5.4, top: 262, story: [
		'Kõige esimene Audi RS-mudel sündis koos Porschega ja pandi kokku Porsche tehases Zuffenhausenis. Porschelt tulid ka pidurid, veljed ja küljepeeglid. Autosid tehti umbes 2900.',
		'The very first Audi RS was made together with Porsche and put together at Porsche\'s plant in Zuffenhausen. The brakes, wheels and door mirrors came from Porsche too. About 2,900 were built.' ] },
	m5e39: { year: 2003, engine: [ '4,9 l V8', '4.9 l V8' ], size: [ 4784, 1800 ], acc: 5.3, top: 250, story: [
		'Esimene M5, mis sai V8 mootori. Sama mootor läks ka BMW Z8 sportautosse. Aastatel 1998 kuni 2003 tehti umbes 20 500 autot.',
		'The first M5 with a V8. The same engine also went into the BMW Z8 sports car. About 20,500 were built from 1998 to 2003.' ] },
	supra: { year: 1998, engine: [ '3,0 l kahe turboga, 6 silindrit', '3.0 l twin-turbo straight-six' ], size: [ 4515, 1810 ], acc: 5.1, top: 250, story: [
		'Neljas Supra tuli müüki 1993. aastal. Tuunijad armastavad selle 2JZ mootorit, sest malmplokk kannatab kordades rohkem võimsust kui tehas lubas. Ikooni tegi autost 2001. aasta film The Fast and the Furious.',
		'The fourth Supra went on sale in 1993. Tuners love its 2JZ engine, because the cast iron block takes several times the power the factory promised. The 2001 film The Fast and the Furious made the car an icon.' ] },
	delta: { year: 1992, engine: [ '2,0 l turbo', '2.0 l turbo' ], size: [ 3900, 1770 ], story: [
		'Lancia Delta võitis ralli MM-i tootjate tiitli kuus korda järjest, 1987 kuni 1992. Kokku kogus ta 46 MM-ralli võitu. Martini värvides auto on viimase tiitliaasta Evoluzione.',
		'The Lancia Delta won the world rally manufacturers\' title six times in a row, 1987 to 1992. It took 46 world rally wins in all. This one in Martini colours is the Evoluzione of the last title year.' ] },
	quattro: { year: 1986, engine: [ '2,1 l turbo, 5 silindrit', '2.1 l turbo five-cylinder' ], size: [ 4240, 1860 ], kw: 350, acc: 3.1, top: 210, story: [
		'Audi vastus Grupp B hullusele: lühendatud kere, hiigeltiivad ja sada täis 3,1 sekundiga. Pärast 1986. aastat Grupp B keelati, sest õnnetused läksid liiga raskeks. 1987. aastal võitis Walter Röhrl sellega Pikes Peaki mäkketõusu.',
		'Audi\'s answer to the madness of Group B: a shortened body, giant wings and 0-100 in 3.1 seconds. After 1986 Group B was banned, because the accidents had become too serious. In 1987 Walter Röhrl won the Pikes Peak hill climb in one.' ] },
	pikes: { year: 1987, engine: [ '1,9 l turbo, mootor keskel', '1.9 l turbo, mid-engined' ], size: [ 3825, 1674 ], story: [
		'Kui Grupp B keelati, viis Peugeot oma 205 T16 Ameerikasse Pikes Peaki mäkketõusule. 1987. aastal jäi Ari Vatanen seal Röhrli Audist maha vähem kui seitse sekundit. Aasta hiljem tuli ta tagasi pikema 405-ga ja võitis.',
		'When Group B was banned, Peugeot took its 205 T16 to the Pikes Peak hill climb in America. In 1987 Ari Vatanen finished less than seven seconds behind Röhrl\'s Audi. A year later he came back with the longer 405 and won.' ] },
	cuda: { year: 1971, engine: [ '7,0 l V8', '7.0 l V8' ], size: [ 4740, 1902 ], acc: 5.8, story: [
		'Hemi mootor tehti algul NASCAR-i jaoks ja jõudis sealt tänavaautodesse. 1971 jäi Hemi \'Cudale viimaseks aastaks, sest heitmenõuded lõpetasid suurte mootorite aja. Sel aastal tehti neid ainult veidi üle saja.',
		'The Hemi engine was first made for NASCAR and went on to road cars from there. 1971 was the Hemi \'Cuda\'s last year, as emission rules ended the age of big engines. Only a little over a hundred were built that year.' ] },
	batmobile: { year: 1989, engine: [ 'Chevrolet V8', 'Chevrolet V8' ], size: [ 6622, 2398 ], nm: 0, story: [
		'Tim Burtoni filmi Batman auto, mille kujundas Anton Fursti tiim. Kere all on kahest Chevrolet Impalast kokku keevitatud raam ja tavaline V8. Filmi jaoks ehitati Inglismaal Pinewoodi stuudios kaks autot.',
		'The car of Tim Burton\'s Batman, designed by Anton Furst\'s team. Under the body are the frames of two Chevrolet Impalas joined together and an ordinary V8. Two cars were built for the film at Pinewood Studios in England.' ] },
	ktm300: { year: 2024, engine: [ '293 cm³ kahetaktiline, 1 silinder', '293 cc two-stroke single' ], size: [ 2170, 850 ], story: [
		'Kahetaktiline enduro: kerge, kuri ja terav. Ratas püsib ise püsti, aga puule ta järele ei anna. Puldi vasak kang viib keha ette või taha ja tõstab esiratta, klaviatuuril teeb seda nitronupp.',
		'A two-stroke enduro: light, sharp and short-tempered. It keeps itself upright, but trees do not move for it. The left stick moves your weight ahead or back and lifts the front wheel; on a keyboard the nitro button does it.' ] },
	defender: { year: 1997, engine: [ '2,5 l diislineli 300Tdi, turbo', '2.5 l 300Tdi diesel four, turbo' ], size: [ 3883, 1790 ], story: [
		'Jäigad sillad, aeglusti ja difrilukud, katuseni ulatuv snorkel. Lase rehvidest õhku välja ja ta ronib sinna, kuhu teised jalgsi lähevad.',
		'Solid axles, a low range, locking differentials and a snorkel up to the roof. Let some air out of the tyres and it climbs where others walk.' ] },
	scania: { year: 2024, engine: [ '12,7 l diislikuues, turbo', '12.7 l diesel six, turbo' ], size: [ 8050, 2550 ], nm: 2350, story: [
		'Päästeameti põhiauto: Scania P450 XT nelikveoga, automaatkastiga ja 2800 liitri veega kere taga. Vesi loksub ja koorem on kõrgel, seega kurvi minnes loeb rahulik käsi rohkem kui võimsus.',
		'The Estonian Rescue Board\'s main engine: a Scania P450 XT with four-wheel drive, an automatic box and 2800 litres of water behind the cab. The water sloshes and the load sits high, so into a bend a calm hand counts for more than power.' ] },
	sprinter: { year: 2012, engine: [ '3,0 l V6 diisel, turbo', '3.0 l V6 diesel, turbo' ], size: [ 6090, 2000 ], story: [
		'Tallinna Kiirabi tööauto: tagaveoline kõrge katusega Sprinter, taga brigaad ja patsient. Teel haiglasse loeb iga järsk pööre ja iga auk.',
		'Tallinn Ambulance\'s daily car: a rear-drive, high-roof Sprinter with the crew and the patient in the back. On the way to hospital every sharp turn and every bump counts.' ] },
	vandura: { year: 1983, engine: [ '5,7 l V8, tuunitud', '5.7 l V8, built' ], size: [ 5131, 2019 ], story: [
		'Musta-halli keret, punast triipu ja katusespoilerit tunneb igaüks, kes 1980ndatel telekat vaatas. Tavaline Vandura oli Ameerika torumeeste ja bändide tööloom. See siin on teleka oma: ehitatud V8, külgtorud ja paugud gaasi lahti lastes.',
		'Anyone who watched television in the 1980s knows the black and grey body, the red stripe and the roof spoiler. The plain Vandura was the workhorse of American plumbers and bands. This one is the television van: a built V8, side pipes and a bang on every lift.' ] },
	fiesta: { year: 2017, engine: [ '1,6 l turbo', '1.6 l turbo' ], size: [ 4130, 1875 ], story: [
		'Selle autoga võitsid Ott Tänak ja Martin Järveoja 2017. aastal Sardiinias oma esimese MM-ralli ja samal suvel ka Saksamaa ralli. Sébastien Ogier tuli Fiestaga maailmameistriks ja M-Sport sai tootjate tiitli.',
		'With this car Ott Tänak and Martin Järveoja won their first world rally, in Sardinia in 2017, and Rally Germany the same summer. Sébastien Ogier became world champion in a Fiesta and M-Sport took the manufacturers\' title.' ] },
	m3e46: { year: 2001, engine: [ '3,2 l, 6 silindrit', '3.2 l straight-six' ], size: [ 4492, 1780 ], acc: 5.2, top: 250, story: [
		'Viimane kuuesilindriline M3 enne V8-t. Mootor pöörab 8000-ni ja annab üle 100 hobujõu liitri kohta ilma turbota. Paljude meelest on just see kõige ilusam M3, mis kunagi tehtud.',
		'The last six-cylinder M3 before the V8. The engine revs to 8,000 and makes over 100 PS a litre without a turbo. Plenty of people call it the best-looking M3 ever made.' ] },
	stratos: { year: 1976, engine: [ '2,4 l V6, Ferrari Dino', '2.4 l V6 from the Ferrari Dino' ], size: [ 3710, 1750 ], story: [
		'Esimene auto, mis ehitati algusest peale ralli võitmiseks. Lühike nagu mikroauto, Ferrari mootor istme taga. Lancia tuli sellega kolm korda järjest maailmameistriks, 1974 kuni 1976.',
		'The first car designed from a clean sheet to win rallies. As short as a city car, with a Ferrari engine behind the seats. Lancia won three world titles in a row with it, 1974 to 1976.' ] },
	omega: { year: 1990, engine: [ '3,0 l 24V, 6 silindrit', '3.0 l 24V straight-six' ], size: [ 4738, 1772 ], acc: 7.6, top: 240, story: [
		'Opeli vastus BMW-le: tagavedu, kolmeliitrine kuuene ja 24 klappi. Tavaline Omega oli 1987. aastal Euroopa aasta auto, 3000 oli selle vihasem vend. Samast kerest tegi Lotus ühe oma aja kiireima sedaani.',
		'Opel\'s answer to BMW: rear drive, a three-litre six and 24 valves. The plain Omega was European Car of the Year for 1987, the 3000 was its angry brother. Lotus turned the same body into one of the fastest saloons of its day.' ] },
	saab900: { year: 1989, engine: [ '2,0 l 16V turbo, 4 silindrit', '2.0 l 16V turbo four-cylinder' ], size: [ 4680, 1690 ], top: 270, story: [
		'Prantsuse Saabi töökoda RBM Performance ehitas selle 1989. aasta Turbo 16S-i ümber: Saab 9000 2,3-liitrise mootori pea, GT28RS turbo ja Rootsis MapTunis seatud Trionic 5. E85 kütusel annab see 401 hj, bensiinil 360. Airflow põrkerauad ja suur tagatiib olid omal ajal Saabi enda kataloogis.',
		'France\'s Saab specialists RBM Performance rebuilt this 1989 Turbo 16S: the head off a Saab 9000 2.3, a GT28RS turbo and Trionic 5 mapped by MapTun in Sweden. On E85 it makes 401 hp, on petrol 360. The Airflow bumpers and the big rear wing were in Saab\'s own catalogue at the time.' ] },
	golf4: { year: 2002, engine: [ '3,2 l VR6', '3.2 l VR6' ], size: [ 4149, 1735 ], acc: 6.6, top: 247, story: [
		'R32-st algas Volkswageni R-mudelite rida. Saksamaal sai seda esimesena kogu kontsernis kahe siduriga DSG käigukastiga, mis on nüüd igal pool. Mängus on ta Polti kiireim kulleriauto.',
		'The R32 started Volkswagen\'s line of R models. In Germany it was the first car of the whole group sold with the twin-clutch DSG gearbox, now found everywhere. In the game it is Polt\'s fastest courier car.' ] },
	fabia: { year: 2026, engine: [ '1,6 l turbo', '1.6 l turbo' ], size: [ 4108, 1820 ], kw: 214, story: [
		'Robert Virves ja Jakko Viilo võitsid selle autoga 2026. aastal Toksporti meeskonnas WRC2 maailmameistritiitli. Fabia RS Rally2 tuli välja 2022. aastal ja selle mootor põhineb tavalisel 2,0 TSI-l.',
		'Robert Virves and Jakko Viilo won the 2026 WRC2 world title with this car in the Toksport team. The Fabia RS Rally2 came out in 2022, and its engine is based on the ordinary 2.0 TSI.' ] },
	i20: { year: 2025, engine: [ '1,6 l turbo', '1.6 l turbo' ], size: [ 4200, 1875 ], story: [
		'Ott Tänaku ja Martin Järveoja 2025. aasta auto numbriga 8, katusel Eesti lipp. Mudel alustas 2022. aastal hübriidina. 2025. aastaks võeti hübriidosa maha ja auto läks kergemaks.',
		'Ott Tänak and Martin Järveoja\'s 2025 car, number 8, with the Estonian flag on the roof. The model started out as a hybrid in 2022. For 2025 the hybrid unit was dropped and the car got lighter.' ] },
	rx7: { year: 1999, engine: [ '1,3 l kaherootoriline, 2 turbot', '1.3 l twin-rotor, twin turbo' ], size: [ 4285, 1760 ], acc: 5.1, top: 250, story: [
		'Mootoris pole kolbe ega klappe, pöörlevad kaks kolmnurkset rootorit. Turbod löövad sisse üksteise järel ja nina on nii kerge, et auto keerab nagu mõttejõul. Jaapani tuunijate ja driftijate pühakuju.',
		'There are no pistons or valves in it, just two spinning triangular rotors. The turbos come in one after the other, and the nose is so light that it turns the moment you think of it. An icon of Japanese tuning and drifting.' ] },
	lmgt3: { year: 2025, engine: [ '5,2 l V8, 8500 p/min', '5.2 l V8, 8,500 rpm' ], size: [ 4687, 2000 ], story: [
		'Puhas ringrajaauto, mis tänavale ei tohiks üldse sattuda. Suur tiib surub kiires kurvis auto vastu asfalti: mida kiiremini sõidad, seda paremini ta püsib. GT3 klassi autod sõidavad ka Le Mansi 24 tunni sõidul.',
		'A pure track car that has no business on the street. The big wing presses it into the tarmac: the faster you go, the better it sticks. GT3 cars also race in the 24 Hours of Le Mans.' ] },
	gt40: { year: 1966, engine: [ '7,0 l V8', '7.0 l V8' ], size: [ 4140, 1780 ], top: 330, story: [
		'Henry Ford II tahtis Ferrarit osta, Enzo ütles viimasel hetkel ära. Ford ehitas vastu auto, mis võitis 1966. aastal Le Mansi esimese, teise ja kolmanda kohaga. Nimi tuleb kõrgusest: 40 tolli ehk 102 sentimeetrit.',
		'Henry Ford II wanted to buy Ferrari, and Enzo backed out at the last moment. So Ford built a car that took first, second and third at Le Mans in 1966. The name is its height: 40 inches, 102 centimetres.' ] },
	groupc: { year: 1991, engine: [ '2,6 l neljarootoriline', '2.6 l four-rotor' ], size: [ 4796, 1998 ], story: [
		'80ndate lõpu Le Mansi prototüüp: ainult mootor, tiib ja istekoht. Neli rootorit karjuvad 9000 pööret minutis. Selline mootor võitis Le Mansi 1991. aastal ja järgmisel aastal rootormootorid seal enam ei stardinud.',
		'A Le Mans prototype of the late 80s: an engine, a wing and somewhere to sit. Four rotors scream at 9,000 rpm. An engine like this won Le Mans in 1991, and the next year no rotary was on the grid.' ] },
	f108: { year: 2008, engine: [ '2,4 l V8, 19 000 p/min', '2.4 l V8, 19,000 rpm' ], size: [ 4600, 1800 ], story: [
		'BMW Sauberi ainus vormel-1 etapivõit tuli selle autoga: 2008. aastal Kanadas võitis Robert Kubica ja Nick Heidfeld oli teine. Marko Asmer oli samal hooajal tiimi testisõitja, esimene eestlane vormel-1 roolis.',
		'BMW Sauber\'s only Formula 1 win came with this car: in Canada in 2008 Robert Kubica won and Nick Heidfeld was second. Marko Asmer was the team\'s test driver that season, the first Estonian at the wheel of a Formula 1 car.' ] },
	// 0-100 and the top speed are with the thrusters (Tesla: 0-60 mph in under 0.59 s, over 230 mph); on the motors 1.6 s and 338 km/h
	roadster: { year: 2026, engine: [ '2 elektrimootorit, 10 gaasitõukurit', '2 electric motors, 10 gas thrusters' ], kw: 1000, acc: 0.6, top: 370, story: [
		'Tesla lubas uut Roadsterit 2017. aastal, valmis auto tuli välja alles 2026. aasta oktoobris. Kumbki mootor veab oma tagaratast, ventilaatorid imevad auto vastu teed. Sajani 0,6 sekundiga jõuab see gaasitõukuritega, ilma nendeta kulub 1,6.',
		'Tesla promised a new Roadster in 2017, but the finished car came only in October 2026. Each motor drives its own rear wheel and fans suck the car onto the road. It needs the gas thrusters to reach 100 km/h in 0.6 seconds; without them it takes 1.6.' ] },
	ioniq5n: { year: 2024, engine: [ 'elektriauto, 2 mootorit', 'electric, 2 motors' ], size: [ 4715, 1940 ], kw: 478, acc: 3.4, top: 260, story: [
		'Ioniq 5 N oli Hyundai N-osakonna esimene elektriauto. NPX1 on selle tuunitud kontsept, mida näidati 2024. aastal Tokyo Auto Salonil: karbonist detailid, suur tiib, kergemad veljed ja madalam vedrustus.',
		'The Ioniq 5 N was the first electric car of Hyundai\'s N division. The NPX1 is its tuned concept, shown at the 2024 Tokyo Auto Salon: carbon parts, a big wing, lighter wheels and lower suspension.' ] },
	nvision74: { year: 2022, engine: [ 'elektriauto, 2 mootorit', 'electric, 2 motors' ], size: [ 4952, 1995 ], kw: 500, acc: 4.0, top: 250, story: [
		'1974. aastal joonistas Giorgetto Giugiaro Hyundaile Pony Coupe, mis tootmisse ei jõudnud. N Vision 74 on selle järeltulija ja veerev labor, mille akut laeb vesinik. Mängus sõidab ta puhtalt aku pealt.',
		'In 1974 Giorgetto Giugiaro drew the Pony Coupe for Hyundai, but it never reached production. The N Vision 74 is its heir and a rolling lab whose battery is charged by hydrogen. In the game it runs on the battery alone.' ] },
};

// the card's cells for a car: [ label (Estonian, for t()), big value, unit, small second value ]
export function carFigures( sp, en ) {

	const I = CAR_INFO[ sp.id ] || {}, num = n => { const s = Number.isInteger( n ) && n !== I.acc ? String( n ) : n.toFixed( 1 ); return en ? s : s.replace( '.', ',' ); };
	const nm = I.nm ?? Math.max( ...sp.curve.map( c => c[ 1 ] ) ), out = [];
	out.push( [ 'Võimsus', num( sp.hp ), 'hj', `${ I.kw || Math.round( sp.hp * 0.7355 ) } kW` ] );
	if ( nm ) out.push( [ 'Pöördemoment', num( nm ), 'Nm' ] );
	if ( I.acc ) out.push( [ '0-100 km/h', num( I.acc ), 's' ] );
	if ( I.top ) out.push( [ 'Tippkiirus', num( I.top ), 'km/h' ] );
	out.push( [ 'Kaal', num( sp.mass ), 'kg' ] );
	if ( I.size ) out.push( [ 'Pikkus x laius', `${ I.size[ 0 ] } x ${ I.size[ 1 ] }`, 'mm' ] );
	return out;

}
