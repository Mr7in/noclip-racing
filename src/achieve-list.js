// The achievements: 200 from Martin's first list, 201 the concert at Lauluväljak (23 Dec 2026) (Martin, 20 Dec 2026; project doc claude/achievementid-skoop.md). One line each:
//   number | source | tiers | unit | nimi | name | mida teha | what to do
// source: a counter of src/achievements.js (`kts`), or `=name`, a value worked out from what the game keeps already
// (achievements.js `derive`). tiers: bronze, silver, gold; one number = a one-off (gold at once); `all` and `half` = of the
// total `derive` gives; `<` in front = less is better. unit: what stands behind the number.
// The number is the key everywhere (the save, the server, the icon in achieve-icons.js, the emblem shape): never renumber,
// never reuse; a new one goes at the END of the list with the next number and names its group in GROUPS.
const TXT = `
1|tree|10/100/1000||RMK tänab|Foresters Love This|Sõida puudele otsa|Drive into trees
2|post|25/250/2500||Postiljon|Post Haste|Sõida otsa tänavapostidele|Drive into street posts
3|bench|5/50/500||Istekohti pole|Standing Room Only|Sõida otsa pargipinkidele|Drive into park benches
4|shelter|5/30/300||Buss täna ei tule|No Bus Today|Sõida otsa ootekodadele|Drive into bus shelters
5|rail|50/500/5000||Kraapimiskunst|Scratch Art|Riiva piirdeid|Scrape crash barriers
6|parked|10/100/1000||Parkisin puudutuse järgi|Parking by Touch|Sõida otsa pargitud autodele|Drive into parked cars
7|house|25/250/2500||Maja ei liikunud|The House Stayed Put|Sõida vastu maja|Drive into buildings
8|board|5/50/250||Reklaam mõjub|Advertising Works|Võta maha raja ääres seisvaid tahvleid|Knock down trackside boards
9|tyres|10/100/1000||Hooajaline rehvivahetus|Seasonal Tyre Change|Lükka laiali rehvivirnu|Send tyre stacks flying
10|cones|25/250/2500||Koonuspea|Conehead|Aja ümber koonuseid|Knock over cones
11|yield|5/50/300||Anna teed, ma tulen|Give Way, I'm Coming|Võta ringradadel maha "Anna teed" märke|Knock down give way signs on the circuits
12|stopsign|5/25/100||STOP on soovitus|STOP Is a Suggestion|Võta ringradadel maha STOP-märke|Knock down STOP signs on the circuits
13|tape|5/50/300||Lint on lõigatud|Ribbon Cutting|Sõida läbi kilelindist Kloostrimetsas|Drive through the tape at Kloostrimetsa
14|burst|5/10/20||Keegel|Bowling Night|Aja 10 sekundi jooksul ümber palju asju|Knock over many things within 10 seconds
15|wallv|150/200/250|km/h|Vundament peab|Solid Foundations|Sõida vastu maja väga kiiresti|Hit a building at very high speed
16|combo6|1||Täiskomplekt|Full Set|Ühe sõiduga puu, post, pink, ootekoda, piire ja pargitud auto|A tree, a post, a bench, a shelter, a barrier and a parked car in one drive
17|revhit|10/50/250||Parkimisandur on soovituslik|Parking Sensor Optional|Tagurda millelegi otsa|Reverse into things
18|smash|100/1000/10000||Linnavalitsus saatis arve|The City Sent a Bill|Lõhu asju kokku|Break things in total
19|evtree|5/50/250||Roheline pööre|Green Transition|Sõida elektriautoga puule otsa|Drive an electric car into trees
20|tree3|1||Need puud alustasid|The Trees Started It|Võta 5 sekundiga maha 3 puud|Take down 3 trees within 5 seconds
21|sink|3/25/100||Tallinna Vesi, püsiklient|Water Company Regular|Uputa auto|Sink the car
22|=sinkcars|3/10/25||Allveelaev, 1 omanik, hooldatud|Submarine, One Owner|Uputa erinevaid autosid|Sink different cars
23|sinkport|1/5/20||Laev läks, mina ka|Missed the Ferry|Sõida merre Vanasadamas|Drive into the sea at the Old Harbour
24|sinknight|1/10/30||Öine suplus|Midnight Swim|Uputa auto kella 22 ja 6 vahel|Sink the car between 10 pm and 6 am
25|sinkpirita|1/5/25||Rannahooaeg avatud|Beach Season Is Open|Sõida vette Pirital|Drive into the water in Pirita
26|waterjump|20/40/80|m|Olümpiahüpe|Olympic Dive|Lenda hüppelt otse vette|Fly off a jump straight into the water
27|drybest|100/500/1500|km|Kuiv seeria|Dry Spell|Sõida järjest ilma uppumata|Drive without sinking
28|sinkfall|1||Joa tagant ei paista|Behind the Waterfall|Uputa auto Keila joa juures|Sink the car at Keila waterfall
29|sinkfood|1||Supp on valmis|Soup Is Ready|Uputa auto koos Polti tellimusega|Sink the car with a Polt order on board
30|sinkev|1/10/50||Ära seda kodus proovi|Don't Try This at Home|Uputa elektriauto|Sink an electric car
31|seabrake|1/5/25||Merevaade hinna sees|Sea View Included|Pidurda 100 km/h pealt seisma päris vee piiril|Brake from 100 km/h to a stop right at the water
32|sink3|1||Õppimiskõver on tasane|Flat Learning Curve|Uputa auto 5 minuti jooksul 3 korda|Sink the car 3 times within 5 minutes
33|jump|25/250/2500||Lennuluba puudub|No Pilot's Licence|Hüppa autoga ja maandu ratastele|Jump and land on your wheels
34|airmin|1/10/60|min|Uus rahvuslik lennufirma|New National Airline|Ole hüpetega kokku õhus|Spend time in the air on jumps
35|=jumpd|30/60/100|m|Kaugushüpe täies varustuses|Long Jump in Full Kit|Tee üks pikk hüpe|Make one long jump
36|=jumpt|2/3/4|s|Pagas jäi maha|Lost Luggage|Püsi ühe hüppega õhus|Stay in the air on one jump
37|runway|1/2/4||Viivitusega väljalend|Delayed Departure|Hüppa ühe sõiduga lennuraja trampliinidelt|Take the runway kickers in one drive
38|roof|5/50/250||Katus alla, tuju üles|Roof Down, Mood Up|Lõpeta katuse peal|End up on the roof
39|landrow|10/25/50||Kass kukub käppadele|Cats Land on Their Feet|Maandu järjest ratastele|Land on your wheels in a row
40|ski|5/25/100||Nõmme kotkas|Eagle of Nõmme|Hüppa Nõmme suusahüppemäelt|Jump off the Nõmme ski hill
41|skirow|3/5/10||Telemark kummiga|Telemark on Tyres|Maandu suusahüppemäel järjest ratastele|Land on your wheels at the ski hill in a row
42|stunt|10/100/500||Harku lennuklubi|Harku Flying Club|Hüppa Harku stuntpargis|Jump in the Harku stunt park
43|busjump|10/50/250||Pilet on valideerimata|Ticket Not Validated|Lenda üle TLT busside|Fly over city buses
44|roll|1/10/50||Pesumasin, 1200 pööret|Washing Machine, 1200 rpm|Keera õhus tünn ja maandu ratastele|Barrel roll and land on your wheels
45|flip|1/5/25||Hommikuvõimlemine|Morning Exercise|Tee autoga salto ja maandu ratastele|Flip the car and land on your wheels
46|landback|1/10/50||Tagurpidi kohal|Arriving Backwards|Maandu nina tagapool|Land facing backwards
47|volvojump|40/60/80|m|Volvo ei ole lennuk|A Volvo Is Not a Plane|Hüppa Volvo 850-ga|Jump in the Volvo 850
48|=jumph|3/6/10|m|Kõrgusekartus|Fear of Heights|Tõuse hüppel maast kõrgele|Rise high off the ground on a jump
49|=km|100/1000/3000|km|Läbisõit ausalt keritud|Honest Mileage|Sõida kokku|Drive in total
50|=hours|2/10/40|h|Homme on ju tööpäev|Work Tomorrow|Mängi kokku|Play in total
51|paldiski|1/10/50||Paldiski ja tagasi|Road to Paldiski|Sõida Tallinnast Paldiskisse|Drive from Tallinn to Paldiski
52|vmax|200/250/300|km/h|Allatuult läks nii|Must Have Been Downhill|Saavuta tippkiirus|Reach a top speed
53|cam|10/100/500||Naeratage, pilt tuleb|Smile for the Camera|Sõida kiiruskaameratest mööda|Pass speed cameras
54|=camv|150/200/250|km/h|Passipilt|Passport Photo|Sõida kaamerast mööda väga kiiresti|Pass a speed camera very fast
55|km130|5/50/300|km|Autokool kutsub tagasi|Driving School Wants a Word|Sõida üle 130 km/h|Drive above 130 km/h
56|kmrev|1/10/50|km|Tagasikäik on ka käik|Reverse Is a Gear Too|Tagurda kokku|Reverse in total
57|revrun|200/500/1500|m|Peegel on nõrkadele|Mirrors Are for the Weak|Tagurda järjest peatumata|Reverse without stopping
58|kmlaagna|10/100/500|km|Laagna kanali kapten|Captain of the Laagna Canal|Sõida Laagna teel|Drive on Laagna tee
59|kmnight|25/250/1000|km|Öine vahetus|Night Shift|Sõida kella 22 ja 6 vahel|Drive between 10 pm and 6 am
60|kmsea|10/100/500|km|Meretuul juustes|Wind in Your Hair|Sõida päris mere ääres|Drive right by the sea
61|kmgrass|1/25/200|km|Heinategu|Haymaking|Sõida murul|Drive on grass
62|kmgravel|5/50/300|km|Suvilasse läheb ka nii|Short Cut to the Cottage|Sõida kruusal|Drive on gravel
63|dayrow|3/7/30||Järjepidev inimene|Creature of Habit|Mängi päevi järjest|Play days in a row
64|daily1|5/30/100||Hommikukohv roolis|Coffee at the Wheel|Sõida päeva esimene kilomeeter|Drive the first kilometre of the day
65|viru|5/25/100||Viru väravad ei ole garaaž|Viru Gate Is Not a Garage|Sõida Viru väravate vahelt läbi|Drive through the Viru Gate
66|steady|2/5/15|km|Kiirustan aeglaselt|Hurrying Slowly|Hoia järjest 45 kuni 50 km/h|Keep 45 to 50 km/h without a break
67|nav|5/50/250||Pööra esimesel võimalusel ümber|Make a U-Turn When Possible|Jõua navigatsiooniga kohale|Arrive with the navigation on
68|kmulemiste|10/100/500|km|Linn ei ole veel valmis|The City Is Not Finished|Sõida Ülemistel|Drive around Ülemiste
69|driftpts|25000/500000/3000000|p|Kummikaupmees|Rubber Merchant|Kogu driftipunkte|Collect drift points
70|=driftbest|3000/10000/25000|p|Ühe hingetõmbega|In One Breath|Tee üks suur kombo|Make one big combo
71|kmdrift|1/10/50|km|Rehvid olid niikuinii vanad|Those Tyres Were Old Anyway|Drifti kokku|Drift in total
72|donut|10/100/1000||Sõõrik moosiga|Jam Doughnut|Tee täisringe koha peal|Spin full circles on the spot
73|round|3/10/50||Ringristmiku püsielanik|Roundabout Resident|Sõida peatumata järjest samu ringe|Go round the same circle without stopping
74|driftule|5000/50000/250000|p|Keskuse parkla noorus|Mall Parking Lot Youth|Drifti Ülemiste keskuse parklas|Drift in the Ülemiste centre car park
75|combofwd|1000/3000/8000|p|Esivedu ei ole vabandus|Front-Wheel Drive Is No Excuse|Tee kombo esiveolise autoga|Make a combo in a front-wheel drive car
76|comboawd|3000/8000/20000|p|Nelikvedu oli vastu|All Four Wheels Objected|Tee kombo nelikveolise autoga|Make a combo in a four-wheel drive car
77|handbrake|100/1000/10000||Käsipidur on ka rool|The Handbrake Also Steers|Tõmba käsipidurit|Pull the handbrake
78|=zones|1/half/all||Väljakute maakler|Estate Agent of Drift|Tee tulemus eri driftiväljakutel|Set a score in different drift areas
79|driftsec|10/20/40|s|Suitsuandur annab alla|The Smoke Alarm Gave Up|Hoia üks drift üleval|Hold one drift
80|drift60|1/25/250||Küljeakna vaade|View from the Side Window|Drifti üle 60 kraadise nurgaga|Drift at an angle over 60 degrees
81|laps|10/100/1000||Ring ringi järel|Round and Round|Sõida ringe ringradadel|Drive laps on the circuits
82|=races|10/100/750||Stardijoonel nähtud|Seen on the Grid|Lõpeta võistlusi|Finish events
83|pb|5/50/200||Isiklik rekord, isiklik rõõm|Personal Best, Personal Joy|Paranda oma parimat aega|Beat your own best time
84|rival|1/25/100||Kummitus jäi maha|Ghosted the Ghost|Alista rivaali kummitus|Beat a rival's ghost
85|=top3|1/5/15||Pildi serval mina|Edge of the Photo|Ole esikolmikus eri edetabelites|Be in the top three of different leaderboards
86|=top1|1/3/10||Näita emale|Show Your Mum|Ole esimene eri edetabelites|Be first on different leaderboards
87|=tracks|3/half/all||Ringraja turist|Track Tourist|Läbi erinevaid ringradasid|Finish different circuits
88|sprints|5/50/250||Villastes sokkides sprint|Sprint in Woolly Socks|Lõpeta sprinte|Finish sprints
89|dailyrun|1/15/100||Päevapraad|Dish of the Day|Sõida päeva sõitu eri päevadel|Drive the daily drive on different days
90|=streets|1/25/100||Tänav sai nime|A Street With Your Name|Tee aeg eri tänavatel|Set a time on different streets
91|=streets2|1/10/50||Edasi-tagasi pilet|Return Ticket|Tee samal tänaval aeg mõlemas suunas|Set a time both ways on the same street
92|lapcity|5/50/300||Nagu aastal 2006|Like It's 2006|Sõida ajaloolist Linnaringi|Drive laps of the historic Linnaring
93|lapkart|5/50/300||Kardiga ei mahtunud|Too Big for a Kart|Sõida Õismäe kardirajal|Drive laps of the Õismäe kart track
94|laplaitse|5/50/250||Laitse suvekülaline|Summer Guest at Laitse|Sõida ringe LaitseRallyPargis|Drive laps at LaitseRallyPark
95|lapklooster|5/50/300||Kloostrimetsa munk|Monk of Kloostrimetsa|Sõida Kloostrimetsa ringi|Drive laps of Kloostrimetsa
96|restart|10/100/1000||See ei lugenud|That One Didn't Count|Alusta võistlust uuesti|Restart an event
97|clean|5/50/300||Puhas töö|Clean Work|Läbi ring või sprint ühegi kokkupõrketa|Finish a lap or a sprint without a hit
98|close|1/5/20||Oleks-poleks|Should've, Could've|Jää oma parimast kuni 0,1 s maha|Miss your best by 0.1 s or less
99|dclass|5/50/250||Aeglane, aga uhke|Slow but Proud|Lõpeta võistlusi D-klassi autoga|Finish events in a class D car
100|samerow|10/25/50||Veel üks ja siis magama|One More, Then Bed|Sõida sama rada järjest|Finish the same event in a row
101|gymclean|1/10/50||Koonuste sõber|Friend of Cones|Lõpeta vigursõit ühegi trahvita|Finish a stunt run without a penalty
102|gymbus|1/10/50||Bussijuht vaatas pealt|The Bus Driver Was Watching|Läbi Bussipargi vigursõit|Finish the bus depot stunt run
103|gymtower|1/10/50||Lift on katki|The Lift Is Broken|Läbi Teletorni trepijooks|Finish the TV tower stair run
104|falls|5/50/250||Gravitatsiooni püsiklient|Gravity's Best Customer|Kuku teletorni rambilt alla|Fall off the TV tower ramp
105|=towert|<110/95/85|s|916 astet, null sammu|916 Steps, None Taken|Läbi Trepijooks kiiresti|Finish the stair run fast
106|terrace|300|s|Rõdu üürile|Balcony for Rent|Sõida teletorni terrassil kokku 5 minutit|Drive on the TV tower terrace for 5 minutes
107|=gyms|1/half/all||Vigurvänt|Trickster|Läbi erinevaid vigursõidu radasid|Finish different stunt courses
108|gymharku|1/10/50||Karjääriredel|Career Ladder|Läbi Karjääri vigursõit|Finish the quarry stunt run
109|gymport|1/10/50||Kaup on kail|Goods on the Quay|Läbi Sadama vigursõit|Finish the harbour stunt run
110|stopbox|5/50/200||Täpselt kasti|Inside the Box|Peatu STOP-kastis esimese korraga|Stop in the STOP box at the first try
111|pensec|10/100/1000|s|Sekundid lähevad arvesse|Every Second Counts|Kogu vigursõidus trahvisekundeid|Collect penalty seconds in stunt runs
112|freestyle|1/10/50||Vaba kava|Free Programme|Lõpeta driftisessioon Harku stuntpargis|Finish a drift session in the Harku stunt park
113|three|1/10/50||Kolm ühes|Three in One|Drift, hüpe ja täisring 15 sekundi jooksul|A drift, a jump and a full circle within 15 seconds
114|twowheel|1/3/8|s|Kaks ratast jäi üle|Two Wheels to Spare|Sõida kahel rattal|Drive on two wheels
115|=orders|3/25/250||Keerame kohale|Bolted to Your Door|Vii Poltis kohale tellimusi|Deliver Polt orders
116|star5|1/25/150||Viis tärni ja naeratus|Five Stars and a Smile|Saa tellimuse eest viis tärni|Get five stars for an order
117|star1|1/10/50||Burger on nüüd kihiti|Deconstructed Burger|Saa tellimuse eest alla kahe tärni|Get under two stars for an order
118|=eur|50/500/3000|€|Palgapäev|Payday|Teeni Poltis kokku|Earn at Polt in total
119|shift|3/8/15||Vahetuse kangelane|Hero of the Shift|Vii ühes vahetuses kohale tellimusi|Deliver orders in one shift
120|tips|10/100/500|€|Jootraha, mitte joogiraha|Tips, Not Sips|Teeni jootraha|Earn tips
121|lastsec|1/10/50||Viimane friikas oli soe|The Last Fry Was Warm|Jõua kohale viimase 5 sekundiga|Arrive in the last 5 seconds
122|cold|1/10/50||Külmalt serveeritud|Best Served Cold|Vii kohale külm toit|Deliver cold food
123|poltday|1/10/60||Ülemus helistas|The Boss Called|Täida Polti päeva väljakutse|Complete Polt's daily challenge
124|kebab|3/25/100||Kebabidiplomaat|Kebab Diplomat|Vii kohale kebabitellimusi|Deliver kebab orders
125|burger|3/25/100||Burger enne tööd|Burger Before Work|Vii kohale burgeritellimusi|Deliver burger orders
126|f1food|1/10/50||Kiirtoit, sõna otseses mõttes|Fast Food, Literally|Vii tellimus kohale F1 autoga|Deliver an order in the F1 car
127|nightfood|3/25/100||Öökull tõi õhtusöögi|The Owl Brought Dinner|Vii tellimus kohale kella 22 ja 6 vahel|Deliver an order between 10 pm and 6 am
128|dropfood|1/10/50||Sõin ise ära|I Ate It Myself|Jäta tellimus viimata|Fail to deliver an order
129|=fooddist|3/8/all||Iga trepikoda on tuttav|Knows Every Doorbell|Vii tellimusi eri linnaosadesse|Deliver to different districts
130|=poltlv|1/3/4|polt|Poldi karjäär|A Career in Bolts|Jõua Polti astmele|Reach a Polt rank
131|=tokens|25/50/100||Märgid maha|Badge Hunter|Kogu Tallinna märke|Collect Tallinn badges
132|=views|5/12/all||Ilus vaade, halb parkimine|Nice View, Bad Parking|Leia vaatekohti|Find viewpoints
133|=photos|3/10/all||Postkaart kodustele|Postcard Home|Pildista vaatekohti|Photograph viewpoints
134|=dist|1/5/all||Sissekirjutus igal pool|Registered Everywhere|Tee linnaosa 100 % valmis|Complete a district 100 %
135|=food|10/50/all||Kõht täis, paak tühi|Full Belly, Empty Tank|Käi eri söögikohtades|Visit different food places
136|lunch|3/5/8||Kolm lõunat ja magustoit|Three Lunches and Dessert|Leia 10 minutiga mitu uut söögikohta|Find new food places within 10 minutes
137|=crates|1/3/6||Keegi jättis tööriistad maha|Somebody Forgot Their Tools|Leia jupikaste|Find part crates
138|=secret|1||See ei ole minu auto|That's Not My Car|Leia auto, mida garaaž ei näita|Find a car the garage does not show
139|mark|5/50/300||Kaardipatrulli seersant|Map Patrol Sergeant|Teata kaardivigadest|Report map faults
140|check|5/50/250||Auk on endiselt auk|Still a Pothole|Täida Kaardipatrulli kontrollülesandeid|Do Map Patrol check tasks
141|toompea|1/25/100||Toompea ilma mandaadita|Toompea Without a Mandate|Käi Toompeal|Visit Toompea
142|freedom|1/10/50||Vaba parkimine Vabaduse väljakul|Free Parking on Freedom Square|Peatu Vabaduse väljakul 10 sekundiks|Stop on Freedom Square for 10 seconds
143|songhorn|5/50/500||Laulupidu ühele|Song Festival for One|Anna Lauluväljakul signaali|Honk at the Song Festival Grounds
144|kmwest|10/100/500|km|Lääs on lai|The Wild West|Sõida Keila ja Paldiski kandis|Drive around Keila and Paldiski
145|pakri|1/10/25||Tuli põleb, kedagi pole|Light On, Nobody Home|Käi Pakri tuletorni juures|Visit Pakri lighthouse
146|fall|1/10/25||Vesi tuli läbi|Plumbing Issue|Käi Keila joa juures|Visit Keila waterfall
147|cliff|1/10/50||Pidurid on korras|The Brakes Work|Peatu Türisalu panga serval|Stop at the edge of the Türisalu cliff
148|border|10/100/500||Linnapiiri pendeldaja|City Limit Commuter|Sõida mööda Tallinna linnasildist|Drive past a Tallinn city sign
149|=malls|3/6/10||Käin ainult vaatamas|Just Browsing|Peatu eri ostukeskuste juures|Stop at different shopping centres
150|=cells|50/250/600||Siin ma veel eksinud ei ole|Not Been Lost Here Yet|Käi eri ruutkilomeetritel|Visit different square kilometres
151|refuel|5/50/250||Täis paak, tühi rahakott|Full Tank, Empty Wallet|Tangi paak täis|Fill the tank
152|fumes|1/10/50||Viimase auruga|Running on Fumes|Tangi siis, kui paagis on alla 2 %|Refuel with less than 2 % in the tank
153|=fuel|10/60/all||Hot dogi pärast tulin|I Came for the Hot Dog|Käi eri tanklates|Visit different fuel stations
154|=chains|1/3/all||Neli kliendikaarti|Four Loyalty Cards|Käi läbi terve tanklakett|Visit every station of a chain
155|dry|1/10/50||Näidik valetas|The Gauge Lied|Sõida paak või aku täiesti tühjaks|Run the tank or the battery dry
156|=charge|5/25/all||Pikendusjuhe|Extension Cord|Käi eri laadijates|Use different chargers
157|charged|3/25/100||Kaks kohvi ja kringel|Two Coffees and a Pretzel|Lae aku täis|Charge the battery full
158|filthy|1/10/50||Musta töö tegija|Dirty Work|Sõida auto päris mustaks|Get the car properly dirty
159|washed|3/30/150||Pesupäev|Laundry Day|Pese must auto puhtaks|Wash a dirty car clean
160|=wash|10/40/all||Vahupidu|Foam Party|Käi eri pesulates|Visit different car washes
161|selfwash|1/10/50||Survepesuri virtuoos|Pressure Washer Virtuoso|Pese auto ise püstoliga puhtaks|Wash the car clean yourself with the gun
162|remud|1/10/50||Viis minutit puhas|Clean for Five Minutes|Sõida minuti jooksul pärast pesu murule või mutta|Drive onto grass or mud within a minute of a wash
163|=shops|3/20/all||Midagi koliseb|Something Is Rattling|Käi eri töökodades|Visit different workshops
164|=engine|3/9/18||Üks jupp jäi üle|One Part Left Over|Ava mootorijupi astmeid|Unlock engine part stages
165|=wheels|3/8/16||Veljed, vahetus mobiili vastu|Rims, Will Swap for Phone|Ava velgi|Unlock wheels
166|=discs|1/2/3||Hiir rattas|Mouse on a Wheel|Ava Hiireformi aerokettaid|Unlock Hiireform aero discs
167|=cars|5/15/all||Garaaž ei ole kummist|The Garage Is Not Elastic|Ava autosid|Unlock cars
168|=cars10|3/12/25||Proovisõit kestab veel|Still on the Test Drive|Sõida 10 km eri autodega|Drive 10 km in different cars
169|=carmax|100/500/2000|km|Truu hing|Faithful Soul|Sõida ühe autoga|Drive one and the same car
170|=kmvolvo|25/250/1000|km|Koer ja kummut mahuvad|Fits a Dog and a Dresser|Sõida Volvoga|Drive the Volvo
171|=kmbmw|25/250/1000|km|Suunatuli oli lisavarustus|Indicators Were Optional|Sõida BMW-ga|Drive a BMW
172|f1mall|1/10/50||Vormel toidupoes|Formula Groceries|Pargi F1 auto ostukeskuse juurde|Park the F1 car at a shopping centre
173|=kmrally|25/250/1000|km|Kaardilugeja jäi koju|Co-Driver Stayed Home|Sõida ralliautoga|Drive a rally car
174|=kmev|25/250/1000|km|Kas see töötab?|Is It Even On?|Sõida elektriautoga|Drive an electric car
175|paint|5/25/100||Teine ring värvi|Second Coat|Vaheta auto värvi|Change a car's colour
176|kmlow|10/100/500|km|Künnis on vaenlane|Speed Bumps Are the Enemy|Sõida kõige madalama vedrustusega|Drive with the lowest ride height
177|kmstock|25/250/1000|km|Tehasest tuli nii|It Came Like This|Sõida ilma ühegi tuuningujupita|Drive without a single tuning part
178|=classes|2/4/6||Klassikokkutulek|Class Reunion|Lõpeta võistlus eri klassi autodega|Finish events in cars of different classes
179|goal|5/50/500||Ründaja, 1400 kilo|Striker, 1400 Kilos|Löö autoga väravaid|Score goals with the car
180|owngoal|1/5/25||Omavärav on ka värav|An Own Goal Is a Goal Too|Löö Live linna mängus omavärav|Score an own goal in a Live city match
181|goals1|3/6/10||Kübaratrikk|Hat Trick|Löö ühes mängus väravaid|Score goals in one game
182|fbwin|1/10/50||Kolm punkti koju|Three Points at Home|Võida jalgpall teiste mängijate vastu|Win a football match against other players
183|=pitches|3/25/half||Õues mängimine|Playing Outside|Löö värav eri linnaväljakutel|Score on different city pitches
184|ballout|1/10/50||Onu, visake pall tagasi|Mister, Our Ball Please|Löö pall väljakult minema|Knock the ball off the pitch
185|livehrs|1/10/30|h|Üksi oli igav|It Was Lonely Alone|Sõida Live linnas koos teistega|Drive in the Live city with others
186|kmconvoy|5/50/250|km|Kolonn|Convoy|Sõida teise mängija lähedal (kuni 50 m)|Drive close to another player (up to 50 m)
187|thursday|1/4/15||Neljapäevane|The Thursday Crowd|Käi neljapäevasel kokkutulekul|Come to the Thursday meet
188|hello|5/50/500||Tere-tere|Hello There|Anna teisele mängijale signaali|Honk at another player
189|bkmax|6/9/13|bk|Kindlustusagendi lemmik|The Insurer's Favourite|Tõsta kindlustuse riskihinnang|Raise your insurance risk score
190|bkmin|<2/1/0|bk|Kaskofirma õudusunenägu|The Insurer's Nightmare|Kukuta kindlustuse riskihinnang|Ruin your insurance risk score
191|=streak|5/15/50|km|Ema istub kõrval|Mum in the Passenger Seat|Sõida järjest puhtalt|Drive cleanly without a break
192|kmwrong|1/10/50|km|Inglismaal käib nii|It's How They Do It in England|Sõida vastassuunas|Drive on the wrong side
193|kmwalk|1/10/50|km|Kõnnitee on ka tee|A Pavement Is Also a Road|Sõida kõnniteel ja haljasalal|Drive on pavements and lawns
194|idle|5/30/120|min|Järvevana ummik|Rush Hour|Seisa autoga paigal|Stand still with the car
195|horn|50/500/5000||Signaal lahendab kõik|The Horn Solves Everything|Anna signaali|Use the horn
196|song|5/50/250||Raadio Autorattad|Car Radio|Kuula lugu lõpuni|Listen to a song to the end
197|=layers|5/12/24||MS Paint, magistrikraad|Master of MS Paint|Tee embleem mitme kihiga|Make an emblem with many layers
198|hitrun|5/10/20||Nutsin, aga lõpetasin|Cried but Finished|Lõpeta võistlus paljude kokkupõrgetega|Finish an event with many hits
199|reset|10/100/1000||Lülita välja ja uuesti sisse|Turn It Off and On Again|Taasta auto teele|Put the car back on the road
200|=golds|10/50/150||Mine korra õue|Go Outside for a Bit|Kogu kuldseid saavutusi|Collect gold achievements
201|gig|1/5/10||Pillerkaar murul|Front Lawn Seats|Kuula Lil Pilla Palla kontserdil lugu lõpuni|Stay for a whole song at Lil Pilla Palla's concert
202|carts|100/1000/5000||Müntki tagasi ei saa|There Goes the Coin|Löö ostukärud laiali|Send shopping trolleys flying
203|cartshed|5/30/150||Kärud viidud|Trolleys Returned|Sõida kärumaju puruks|Smash trolley shelters
204|cartburst|20/40/80||Must reede|Black Friday|Löö 10 sekundiga laiali võimalikult palju kärusid|Send as many trolleys as you can flying within 10 seconds
205|=cartchains|3/6/10||Kliendikaart igasse poodi|A Loyalty Card for Every Shop|Lõhu eri kettide kärumaju|Smash trolley shelters of different chains
206|ecorun|3/10/30|km|Muna pedaali all|Egg Under the Pedal|Sõida järjest nii, et keskmine kulu on kuni 12 L/100 km|Keep your average at 12 L/100 km or less in one go
207|tankkm|25/40/55|km|Tankla omanik nutab|The Station Owner Is Crying|Sõida ühe paagi või akuga võimalikult kaugele|Go as far as you can on one tank or battery
208|coast|300/800/1500|m|Bensiin on kallis|Petrol Isn't Cheap|Veere järjest ilma gaasi ja pidurita|Roll in one go without throttle or brake
209|thirst|40/60/80|L/100 km|Paagis on auk|There's a Hole in the Tank|Aja ühe kilomeetri keskmine kulu lakke|Drive up the average use over one kilometre
210|brick|10/25/60|s|Telliskivi pedaalil|Brick on the Pedal|Hoia gaas järjest põhjas|Keep the throttle flat in one go
211|litres|20/200/1000|L|Naftašeigi lemmikklient|The Oil Sheikh's Favourite|Põleta kütust kokku|Burn fuel in total
212|trainside|1/10/50|km|Sama suund, teine pilet|Same Way, Other Ticket|Sõida liikuva Elroni rongi kõrval|Drive alongside a moving Elron train
213|trainpass|3/30/150||Elron, näeme jaamas|See You at the Station|Sõida liikuvast rongist ette|Overtake a moving train
214|trainclose|1/10/50||Mahub küll|Plenty of Room|Ületa rööpad vahetult rongi nina eest|Cross the rails right in front of a train
215|trainhit|1/10/50||Rong väljus graafikus|Departed on Schedule|Jää rongile ette|Get in a train's way
216|gates|3/25/150||Tõkkepuu tõmbas lühema|The Barrier Drew the Short Straw|Sõida raudteel kinnisest tõkkepuust läbi|Drive through closed level crossing barriers
217|raildrive|1/10/50|km|Rööpmelaius ei klapi|Wrong Gauge|Sõida mööda rööpaid|Drive along the railway tracks
218|=stopsn|3/12/all||Järgmine peatus|Next Stop|Sõida eri rongipeatuste perroonile|Drive onto the platforms of different railway stops
219|trainwin|1/10/50||Kiirem kui kiirrong|Faster Than the Express|Võida võidusõit rongiga|Win a race against the train
220|trainover|1||Katusel pole kontrolöri|No Conductor on the Roof|Lenda autoga üle sõitva rongi|Fly over a train
221|stall|10/100/500||Turupäev|Market Day|Lükka Nõmme turul letid ümber|Knock over the stalls at Nõmme market
222|lenn|1/3/7||Seie saagu lenn|Let There Be a Town|Käi ühel päeval Glehni kuju, Nõmme silla ja turu juures|Visit Glehn's statue, Nõmme bridge and the market on the same day
223|fountlap|1/5/20||Turutiir|Market Lap|Drifti järjest täisringe ümber turu purskkaevu|Drift full laps in a row round the market fountain
224|turgfood|1/10/50||Kartulikott|Sack of Potatoes|Vii Polti tellimusi Nõmme turult|Deliver Polt orders from Nõmme market
225|evmkm|3/25/100|km|Vabaõhumuuseumi fänn|Open Air Museum Superfan|Sõida Vabaõhumuuseumi territooriumil|Drive in the grounds of the Open Air Museum
226|=evmfarms|6/15/all||Rehielamu ekspert|Barn-Dwelling Expert|Käi Vabaõhumuuseumis eri talude, tuulikute ja kõrtsi juures|Visit different farms, windmills and the inn at the Open Air Museum
227|evmslow|300/1000/3000|m|Hobune oli kiirem|The Horse Was Faster|Sõida muuseumis järjest kuni 15 km/h|Drive at 15 km/h or less in one go at the museum
228|evmlog|3/30/200||Ilma ühegi naelata|Not a Single Nail|Kontrolli autoga, kas muuseumi palkmajad peavad|Test with your car whether the museum's log houses hold
229|evmdance|5/50/300||Kaera-Jaan|Kaera-Jaan, the Folk Dance|Tee Vabaõhumuuseumis täisringe koha peal|Spin full circles on the spot at the Open Air Museum
230|redlight|5/50/500||Punane on ka värv|Red Is Just a Colour|Sõida punase tulega foorist läbi|Drive through a red light
231|amberlight|5/50/300||Foor oli ju roosa|It Was Basically Pink|Sõida kollase tulega foorist läbi|Drive through a light on amber
232|waitgreen|5/50/500||Ootasin ära nagu inimene|Waited Like a Decent Person|Oota punase taga ära ja sõida edasi rohelisega|Wait behind a red light and go on green
233|noentry|3/30/300||Telliskivi oli kaunistuseks|The No Entry Sign Was Decoration|Sõida keelumärgist mööda|Drive past a sign that forbids the way
234|limitkm|10/100/500|km|Nii nagu märgil kirjas|Exactly What the Sign Says|Sõida kiirust ületamata|Drive without going over the speed limit
235|limitrow|3/10/30|km|Vanaema oleks uhke|Grandma Would Be Proud|Sõida järjest nii, et kiirus kordagi piirangut ei ületa|Drive in one go without ever breaking the speed limit
236|slowkm|2/20/100|km|Tigu möödus vasakult|Overtaken by a Snail|Sõida kuni 30 alal piirangu järgi|Keep to the limit where it is 30 or less
237|overkm|5/50/300|km|Märk oli soovituslik|The Sign Was a Suggestion|Sõida üle lubatud kiiruse|Drive over the speed limit
238|overmax|50/100/180|km/h|Liitsin kaks märki kokku|I Added Two Signs Together|Ületa lubatud kiirust nii palju korraga|Go this far over the speed limit
239|yard90|1/10/50||Õueala Grand Prix|Residential Yard Grand Prix|Sõida õuealal üle 90 km/h|Do over 90 km/h in a residential yard zone
240|limitsign|3/30/300||Piirang on tühistatud|Speed Limit Cancelled|Sõida kiirusepiirangu märk maha|Knock down a speed limit sign
241|lgate|10/100/500||Šlangbaumi meister|Grand Master of Barriers|Sõida parklate tõkkepuid maha|Drive through car park barriers
242|plank|50/1000/10000||Naaber võib nüüd sisse vaadata|The Neighbours Can See In Now|Sõida plankaedu ja lippaedu maha|Flatten plank and picket fences
243|wire|50/1000/8000||Võrk jäi vahele|Caught in the Net|Sõida võrkaedu ja paneelaedu maha|Flatten wire and mesh fences
244|ironfence|25/250/2500||Vanametalli kokkuost|Scrap Metal Wanted|Sõida metallaedu ja piirdeid maha|Flatten metal fences and railings
245|hedge|50/1000/10000||Hekk sai pügatud|The Hedge Got a Trim|Sõida hekist läbi|Drive through hedges
246|fenceburst|10/25/60||Otse on lühem|The Shortcut Was Shorter|Võta 10 sekundiga maha võimalikult palju aiapaneele|Flatten as many fence panels as you can within 10 seconds
247|bin|10/100/1000||Prügi sai sorteeritud|Waste Sorted|Sõida prügikaste ümber|Knock over litter bins
248|bollard|10/100/1000||Pollar põlvitas|The Bollard Took a Knee|Sõida pollareid ja betoonplokke ümber|Knock over bollards and concrete blocks
249|sign|10/100/1000||Märgiline tähendus|A Sign of the Times|Sõida liiklusmärke maha|Knock down traffic signs
250|hydrant|3/30/150||Päästeamet palus helistada|The Fire Brigade Called|Sõida otsa tuletõrjehüdrantidele|Drive into fire hydrants
251|locker|3/30/150||Pakk on kohal|Your Parcel Has Arrived|Sõida pakiautomaate ümber|Knock over parcel lockers
252|rack|5/50/500||Rattaga oleks kiirem|A Bike Would Be Quicker|Sõida rattahoidjaid maha|Flatten bicycle racks
253|recyc|5/50/300||Ringmajandus|Circular Economy|Lükka pakendi- ja paberikonteinereid ümber|Knock over recycling containers
254|planter|5/50/300||Lilled sulle, linn|Flowers for the City|Sõida lillekaste ümber|Knock over flower boxes
255|picnic|3/30/150||Piknik jääb ära|Picnic Cancelled|Sõida piknikulaudu ümber|Knock over picnic tables
256|postbox|1/10/50||Kiri läks teele|The Letter Is on Its Way|Sõida postkaste maha|Knock down post boxes
257|cabinet|3/30/150||Kvartal jäi pimedaks|Lights Out on the Block|Sõida otsa elektrikappidele|Drive into electrical cabinets
258|concfence|10/100/1000||Müür langes|The Wall Came Down|Sõida kivimüüre ja betoonaedu maha|Bring down stone walls and concrete fences
259|=furnkinds|5/10/all||Linnamööbli kataloog|The Street Furniture Catalogue|Lõhu eri liiki linnamööblit ja aedu|Break different kinds of street furniture and fences
`;

export const ACH = TXT.trim().split( '\n' ).map( l => {

	const [ n, src, tiers, unit, name, en, what, whatEn ] = l.split( '|' ), low = tiers[ 0 ] === '<';
	return { n: + n, src, low, unit, name, en, what, whatEn, tiers: ( low ? tiers.slice( 1 ) : tiers ).split( '/' ).map( v => v === 'all' || v === 'half' ? v : + v ) };

} );
export const ACH_BY = new Map( ACH.map( a => [ a.n, a ] ) );

// [ id, nimi, name, first, last, and a second run: first, last ]
export const GROUPS = [
	[ 'smash', 'Lammutustööd', 'Demolition', 1, 20, 202, 205 ], [ 'street', 'Linnamööbel ja aiad', 'Street Furniture and Fences', 241, 259 ], [ 'water', 'Veeteed', 'Waterways', 21, 32 ], [ 'air', 'Õhuruum', 'Airspace', 33, 48 ],
	[ 'road', 'Kilomeetrid ja kiirus', 'Miles and Speed', 49, 68 ], [ 'drift', 'Külg ees', 'Sideways', 69, 80 ], [ 'race', 'Aja peale', 'Against the Clock', 81, 100 ],
	[ 'circus', 'Tsirkus', 'Circus', 101, 114 ], [ 'polt', 'Polt', 'Polt', 115, 130 ], [ 'map', 'Kaart lahti', 'Map Unfolded', 131, 150, 221, 229 ],
	[ 'train', 'Raudtee', 'Railway', 212, 220 ],
	[ 'service', 'Kütus, vaht ja mutrid', 'Fuel, Foam and Bolts', 151, 166, 206, 211 ], [ 'garage', 'Garaaž', 'Garage', 167, 178 ],
	[ 'team', 'Pall ja seltskond', 'Ball and Company', 179, 188 ], [ 'misc', 'Liikluskultuur ja muu', 'Manners and the Rest', 189, 201, 230, 240 ],
].map( ( [ id, name, en, a, b, c = 0, d = 0 ] ) => ( { id, name, en, items: ACH.filter( q => q.n >= a && q.n <= b || q.n >= c && q.n <= d ) } ) );
