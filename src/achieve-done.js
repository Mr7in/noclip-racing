// What the notice says was done (Martin, 23 Dec 2026: the name alone did not tell how many of what): it stands right behind the
// number, "100 | puud", so it is counted things, never an instruction. One line per achievement, same number as in achieve-list.js:
//   number | eesti | English        `one~many` where 1 reads differently; a leading `!` = the whole sentence, shown without a number
// (one-offs). The unit (km, m, s ...) comes from the list, before this text. scripts/achieve-test.mjs checks that none is missing.
const TXT = `
1|puu maha sõidetud~puud maha sõidetud|tree hit~trees hit
2|tänavapost rammitud~tänavaposti rammitud|street post hit~street posts hit
3|pargipink rammitud~pargipinki rammitud|park bench hit~park benches hit
4|ootekoda rammitud~ootekoda rammitud|bus shelter hit~bus shelters hit
5|kord vastu piiret~korda vastu piiret|barrier scrape~barrier scrapes
6|pargitud auto rammitud~pargitud autot rammitud|parked car hit~parked cars hit
7|kord vastu maja~korda vastu maja|building hit~building hits
8|tahvel maas~tahvlit maas|board down~boards down
9|rehvivirn laiali~rehvivirna laiali|tyre stack scattered~tyre stacks scattered
10|koonus ümber~koonust ümber|cone knocked over~cones knocked over
11|"Anna teed" märk maas~"Anna teed" märki maas|give way sign down~give way signs down
12|STOP-märk maas~STOP-märki maas|STOP sign down~STOP signs down
13|kord lindist läbi~korda lindist läbi|time through the tape~times through the tape
14|asi ümber 10 sekundiga~asja ümber 10 sekundiga|thing down in 10 seconds~things down in 10 seconds
15|vastu maja|into a building
16|!Puu, post, pink, ootekoda, piire ja auto ühe sõiduga|!Tree, post, bench, shelter, barrier and car in one drive
17|kord tagurdades otsa~korda tagurdades otsa|hit in reverse~hits in reverse
18|asi lõhutud~asja lõhutud|thing broken~things broken
19|puu elektriautoga~puud elektriautoga|tree hit in an electric car~trees hit in an electric car
20|!3 puud 5 sekundiga maas|!3 trees down in 5 seconds
21|kord uputatud~korda uputatud|time sunk~times sunk
22|eri auto uputatud~eri autot uputatud|different car sunk~different cars sunk
23|kord Vanasadamas merre~korda Vanasadamas merre|dive at the Old Harbour~dives at the Old Harbour
24|öine uputamine~öist uputamist|night sinking~night sinkings
25|kord Pirital vette~korda Pirital vette|dive in Pirita~dives in Pirita
26|lendu otse vette|of flight into the water
27|järjest kuival|in a row without sinking
28|!Auto uputatud Keila joa juures|!Car sunk at Keila waterfall
29|!Auto uputatud koos Polti tellimusega|!Car sunk with a Polt order on board
30|kord elektriauto uputatud~korda elektriauto uputatud|electric car sunk~electric cars sunk
31|pidurdus vee piiril~pidurdust vee piiril|stop at the water's edge~stops at the water's edge
32|!3 uputamist 5 minutiga|!Sunk 3 times in 5 minutes
33|hüpe ratastele~hüpet ratastele|jump landed~jumps landed
34|kokku õhus|in the air in total
35|ühe hüppega|in one jump
36|õhus ühe hüppega|in the air on one jump
37|trampliin ühe sõiduga~trampliini ühe sõiduga|runway kicker in one drive~runway kickers in one drive
38|kord katusel~korda katusel|time on the roof~times on the roof
39|maandumine järjest ratastele~maandumist järjest ratastele|landing on wheels in a row~landings on wheels in a row
40|hüpe Nõmme mäelt~hüpet Nõmme mäelt|jump off the Nõmme hill~jumps off the Nõmme hill
41|maandumine mäel järjest ratastele~maandumist mäel järjest ratastele|clean ski hill landing in a row~clean ski hill landings in a row
42|hüpe stuntpargis~hüpet stuntpargis|stunt park jump~stunt park jumps
43|buss üle lennatud~bussi üle lennatud|bus flown over~buses flown over
44|tünn õhus~tünni õhus|barrel roll~barrel rolls
45|salto~saltot|flip~flips
46|maandumine tagurpidi~maandumist tagurpidi|landing backwards~landings backwards
47|Volvoga lennatud|flown in the Volvo
48|maast kõrgemal|off the ground
49|kokku sõidetud|driven in total
50|kokku mängitud|played in total
51|kord Paldiskisse~korda Paldiskisse|trip to Paldiski~trips to Paldiski
52|tippkiirus|top speed
53|kiiruskaamera~kiiruskaamerat|speed camera passed~speed cameras passed
54|kaamerast mööda|past a camera
55|üle 130 km/h|above 130 km/h
56|tagurdatud|in reverse
57|tagurdatud peatumata|in reverse without stopping
58|Laagna teel|on Laagna tee
59|öösel sõidetud|driven at night
60|mere ääres|by the sea
61|murul|on grass
62|kruusal|on gravel
63|päev järjest~päeva järjest|day in a row~days in a row
64|päev rooli taga~päeva rooli taga|day at the wheel~days at the wheel
65|kord Viru väravatest läbi~korda Viru väravatest läbi|time through the Viru Gate~times through the Viru Gate
66|järjest 45 kuni 50 km/h|in a row at 45 to 50 km/h
67|kord navigatsiooniga kohal~korda navigatsiooniga kohal|arrival with navigation~arrivals with navigation
68|Ülemistel|around Ülemiste
69|driftipunkti|drift points
70|punkti ühe komboga|points in one combo
71|külg ees|sideways
72|täisring koha peal~täisringi koha peal|full spin~full spins
73|ring järjest~ringi järjest|round in a row~rounds in a row
74|punkti Ülemiste parklas|points at the Ülemiste car park
75|punkti ühe komboga esiveolisega|points in one front-wheel drive combo
76|punkti ühe komboga nelikveolisega|points in one four-wheel drive combo
77|käsipiduritõmme~käsipiduritõmmet|handbrake pull~handbrake pulls
78|driftiväljak~driftiväljakut|drift area~drift areas
79|üks drift järjest|in one drift
80|drift üle 60 kraadi~drifti üle 60 kraadi|drift over 60 degrees~drifts over 60 degrees
81|ring ringrajal~ringi ringrajal|circuit lap~circuit laps
82|lõpetatud võistlus~lõpetatud võistlust|event finished~events finished
83|parandatud rekord~parandatud rekordit|best time beaten~best times beaten
84|alistatud kummitus~alistatud kummitust|ghost beaten~ghosts beaten
85|esikolmiku koht~esikolmiku kohta|top three place~top three places
86|esikoht~esikohta|first place~first places
87|läbitud ringrada~läbitud ringrada|circuit finished~circuits finished
88|lõpetatud sprint~lõpetatud sprinti|sprint finished~sprints finished
89|päeva sõit~päeva sõitu|daily drive~daily drives
90|tänav ajaga kirjas~tänavat ajaga kirjas|street with your time~streets with your time
91|tänav mõlemas suunas~tänavat mõlemas suunas|street both ways~streets both ways
92|ajalooline Linnaringi ring~ringi ajaloolisel Linnaringil|historic Linnaring lap~historic Linnaring laps
93|ring Õismäe kardirajal~ringi Õismäe kardirajal|lap at the Õismäe kart track~laps at the Õismäe kart track
94|ring Laitses~ringi Laitses|lap at Laitse~laps at Laitse
95|Kloostrimetsa ring~Kloostrimetsa ringi|lap of Kloostrimetsa~laps of Kloostrimetsa
96|kord uuesti alustatud~korda uuesti alustatud|restart~restarts
97|puhas sõit~puhast sõitu|clean run~clean runs
98|kord 0,1 s rekordist puudu~korda 0,1 s rekordist puudu|miss by 0.1 s~misses by 0.1 s
99|võistlus D-klassi autoga~võistlust D-klassi autoga|event in a class D car~events in a class D car
100|kord sama rada järjest~korda sama rada järjest|run of the same event in a row~runs of the same event in a row
101|trahvita vigursõit~trahvita vigursõitu|stunt run without a penalty~stunt runs without a penalty
102|Bussipargi vigursõit~Bussipargi vigursõitu|bus depot stunt run~bus depot stunt runs
103|trepijooks~trepijooksu|stair run~stair runs
104|kukkumine teletorni rambilt~kukkumist teletorni rambilt|fall off the tower ramp~falls off the tower ramp
105|trepijooksu aeg|stair run time
106|!5 minutit teletorni terrassil|!5 minutes on the TV tower terrace
107|vigursõidu rada~vigursõidu rada|stunt course finished~stunt courses finished
108|Karjääri vigursõit~Karjääri vigursõitu|quarry stunt run~quarry stunt runs
109|sadama vigursõit~sadama vigursõitu|harbour stunt run~harbour stunt runs
110|kord täpselt STOP-kastis~korda täpselt STOP-kastis|first-try stop in the box~first-try stops in the box
111|trahvi kogutud|of penalties collected
112|driftisessioon Harkus~driftisessiooni Harkus|drift session in Harku~drift sessions in Harku
113|kord drift, hüpe ja täisring~korda drift, hüpe ja täisring|drift, jump and spin combo~drift, jump and spin combos
114|kahel rattal|on two wheels
115|tellimus kohal~tellimust kohal|order delivered~orders delivered
116|viie tärni tellimus~viie tärni tellimust|five-star order~five-star orders
117|tellimus alla kahe tärni~tellimust alla kahe tärni|order under two stars~orders under two stars
118|Poltis teenitud|earned at Polt
119|tellimus ühes vahetuses~tellimust ühes vahetuses|order in one shift~orders in one shift
120|jootraha|in tips
121|kord viimase 5 sekundiga~korda viimase 5 sekundiga|arrival in the last 5 seconds~arrivals in the last 5 seconds
122|külm tellimus kohal~külma tellimust kohal|cold order delivered~cold orders delivered
123|Polti päeva väljakutse~Polti päeva väljakutset|Polt daily challenge~Polt daily challenges
124|kebabitellimus~kebabitellimust|kebab order~kebab orders
125|burgeritellimus~burgeritellimust|burger order~burger orders
126|tellimus F1 autoga~tellimust F1 autoga|order in the F1 car~orders in the F1 car
127|öine tellimus~öist tellimust|night order~night orders
128|viimata tellimus~viimata tellimust|order not delivered~orders not delivered
129|linnaosa tellimusega käidud~linnaosa tellimusega käidud|district delivered to~districts delivered to
130|on sinu uus aste|is your new rank
131|Tallinna märk~Tallinna märki|Tallinn badge~Tallinn badges
132|vaatekoht leitud~vaatekohta leitud|viewpoint found~viewpoints found
133|vaatekoht pildil~vaatekohta pildil|viewpoint photographed~viewpoints photographed
134|linnaosa 100 % valmis~linnaosa 100 % valmis|district 100 % complete~districts 100 % complete
135|söögikoht käidud~söögikohta käidud|food place visited~food places visited
136|uus söögikoht 10 minutiga~uut söögikohta 10 minutiga|new food place in 10 minutes~new food places in 10 minutes
137|jupikast leitud~jupikasti leitud|part crate found~part crates found
138|!Salajane auto leitud|!Secret car found
139|kaardiviga teatatud~kaardiviga teatatud|map fault reported~map faults reported
140|kontrollülesanne tehtud~kontrollülesannet tehtud|check task done~check tasks done
141|kord Toompeal~korda Toompeal|visit to Toompea~visits to Toompea
142|peatus Vabaduse väljakul~peatust Vabaduse väljakul|stop on Freedom Square~stops on Freedom Square
143|signaal Lauluväljakul~signaali Lauluväljakul|honk at the Song Festival Grounds~honks at the Song Festival Grounds
144|Keila ja Paldiski kandis|around Keila and Paldiski
145|kord Pakri tuletorni juures~korda Pakri tuletorni juures|visit to Pakri lighthouse~visits to Pakri lighthouse
146|kord Keila joa juures~korda Keila joa juures|visit to Keila waterfall~visits to Keila waterfall
147|peatus panga serval~peatust panga serval|stop at the cliff edge~stops at the cliff edge
148|kord linnasildist mööda~korda linnasildist mööda|city sign passed~city signs passed
149|ostukeskus käidud~ostukeskust käidud|shopping centre visited~shopping centres visited
150|ruutkilomeeter käidud~ruutkilomeetrit käidud|square kilometre visited~square kilometres visited
151|kord paak täis~korda paak täis|full tank~full tanks
152|kord tangitud viimase auruga~korda tangitud viimase auruga|refuel on fumes~refuels on fumes
153|tankla käidud~tanklat käidud|fuel station visited~fuel stations visited
154|tanklakett läbi käidud~tanklaketti läbi käidud|station chain completed~station chains completed
155|kord täiesti tühi~korda täiesti tühi|time run dry~times run dry
156|laadija kasutatud~laadijat kasutatud|charger used~chargers used
157|kord aku täis~korda aku täis|full charge~full charges
158|kord auto päris must~korda auto päris must|time properly dirty~times properly dirty
159|kord puhtaks pestud~korda puhtaks pestud|dirty car washed~dirty cars washed
160|pesula käidud~pesulat käidud|car wash visited~car washes visited
161|kord ise püstoliga pestud~korda ise püstoliga pestud|wash with the gun~washes with the gun
162|kord kohe jälle mustaks~korda kohe jälle mustaks|time straight back in the mud~times straight back in the mud
163|töökoda käidud~töökoda käidud|workshop visited~workshops visited
164|mootorijupi aste~mootorijupi astet|engine part stage~engine part stages
165|velg avatud~velge avatud|wheel unlocked~wheels unlocked
166|aeroketas avatud~aeroketast avatud|aero disc unlocked~aero discs unlocked
167|auto avatud~autot avatud|car unlocked~cars unlocked
168|auto 10 km läbi sõidetud~autot 10 km läbi sõidetud|car driven for 10 km~cars driven for 10 km
169|ühe autoga|in one car
170|Volvoga|in the Volvo
171|BMW-ga|in a BMW
172|kord F1 autoga ostukeskuses~korda F1 autoga ostukeskuses|F1 trip to the shops~F1 trips to the shops
173|ralliautoga|in a rally car
174|elektriautoga|in an electric car
175|värvivahetus~värvivahetust|new colour~new colours
176|kõige madalamal|at the lowest ride height
177|ilma tuuningujuppideta|without tuning parts
178|autoklass võistlustel~autoklassi võistlustel|car class raced~car classes raced
179|värav~väravat|goal~goals
180|omavärav~omaväravat|own goal~own goals
181|värav ühes mängus~väravat ühes mängus|goal in one game~goals in one game
182|võidetud mäng~võidetud mängu|match won~matches won
183|väljak väravaga~väljakut väravaga|pitch scored on~pitches scored on
184|pall väljakult minema~palli väljakult minema|ball off the pitch~balls off the pitch
185|Live linnas koos teistega|in the Live city with others
186|teise mängija kõrval|close to another player
187|neljapäevane kokkutulek~neljapäevast kokkutulekut|Thursday meet~Thursday meets
188|signaal teisele mängijale~signaali teisele mängijale|honk at a player~honks at players
189|on su kindlustuse riskihinnang|is your insurance risk score
190|on su kindlustuse riskihinnang|is your insurance risk score
191|järjest puhtalt|in a row, clean
192|vastassuunas|on the wrong side
193|kõnniteel ja haljasalal|on pavements and lawns
194|paigal seistud|standing still
195|signaal~signaali|honk~honks
196|lugu lõpuni kuulatud~lugu lõpuni kuulatud|song heard to the end~songs heard to the end
197|kiht embleemil~kihti embleemil|emblem layer~emblem layers
198|kokkupõrge ühes võistluses~kokkupõrget ühes võistluses|hit in one event~hits in one event
199|kord teele taastatud~korda teele taastatud|time put back on the road~times put back on the road
200|kuldne saavutus~kuldset saavutust|gold achievement~gold achievements
201|lugu kontserdil lõpuni~lugu kontserdil lõpuni|whole song at the concert~whole songs at the concert
202|käru laiali löödud~käru laiali löödud|trolley sent flying~trolleys sent flying
203|kärumaja puruks~kärumaja puruks|trolley shelter smashed~trolley shelters smashed
204|käru 10 sekundiga~käru 10 sekundiga|trolley in 10 seconds~trolleys in 10 seconds
205|keti kärumaja puruks~keti kärumajad puruks|chain's shelter smashed~chains' shelters smashed
206|järjest säästlikult|in a row, frugally
207|ühe paagi või akuga|on one tank or battery
208|järjest veeretud|rolled in one go
209|ühe kilomeetri keskmisena|averaged over a kilometre
210|järjest gaas põhjas|flat out in one go
211|kütust põletatud|of fuel burnt
212|rongi kõrval|beside a train
213|rongist möödutud~rongist möödutud|train overtaken~trains overtaken
214|kord rongi nina eest läbi~korda rongi nina eest läbi|crossing in front of a train~crossings in front of a train
215|kord rongile ette jäädud~korda rongile ette jäädud|time in a train's way~times in a train's way
216|tõkkepuu murtud~tõkkepuud murtud|barrier broken~barriers broken
217|mööda rööpaid|along the tracks
218|peatuse perroonil käidud~peatuse perroonil käidud|stop's platform visited~stops' platforms visited
219|võit rongi üle~võitu rongi üle|win over the train~wins over the train
220|!Üle rongi lennatud|!Flew over a train
221|turulett ümber lükatud~turuletti ümber lükatud|market stall knocked over~market stalls knocked over
222|päev Glehni, silla ja turuga~päeva Glehni, silla ja turuga|day with Glehn, the bridge and the market~days with Glehn, the bridge and the market
223|driftiring ümber purskkaevu~driftiringi ümber purskkaevu|drift lap round the fountain~drift laps round the fountain
224|turu tellimus kohale viidud~turu tellimust kohale viidud|market order delivered~market orders delivered
225|muuseumi teedel|on the museum's paths
226|talu ja tuulikut~talu ja tuulikut|old house visited~old houses visited
227|järjest hobuse tempos|in one go at a horse's pace
228|palkmaja proovitud~palkmaja proovitud|log house tested~log houses tested
229|tiir Kaera-Jaani~tiiru Kaera-Jaani|turn of Kaera-Jaan~turns of Kaera-Jaan
230|kord punasega läbi~korda punasega läbi|time through on red~times through on red
231|kord roosaga läbi~korda roosaga läbi|time through on pink~times through on pink
232|punane ära oodatud~punast ära oodatud|red light waited out~red lights waited out
233|keelumärk eiratud~keelumärki eiratud|sign ignored~signs ignored
234|piirangu järgi sõidetud|driven within the limit
235|järjest piirangu järgi|in one go within the limit
236|aeglasel alal piirangu järgi|kept to a limit of 30 or less
237|üle lubatud kiiruse sõidetud|driven over the limit
238|üle lubatud kiiruse|over the limit
239|kord õuealal üle 90~korda õuealal üle 90|time over 90 in a yard~times over 90 in a yard
240|kiirusemärk maas~kiirusemärki maas|speed sign down~speed signs down
241|tõkkepuu maha sõidetud~tõkkepuud maha sõidetud|barrier flattened~barriers flattened
242|aiapaneel lapiti~aiapaneeli lapiti|fence panel flattened~fence panels flattened
243|võrkaia jupp maas~võrkaia juppi maas|mesh panel flattened~mesh panels flattened
244|metallaia jupp maas~metallaia juppi maas|metal panel flattened~metal panels flattened
245|heki jupp pügatud~heki juppi pügatud|piece of hedge trimmed~pieces of hedge trimmed
246|aiapaneel 10 sekundiga~aiapaneeli 10 sekundiga|panel in 10 seconds~panels in 10 seconds
247|prügikast ümber~prügikasti ümber|bin knocked over~bins knocked over
248|pollar maas~pollarit maas|bollard down~bollards down
249|liiklusmärk maas~liiklusmärki maas|sign down~signs down
250|hüdrant maas~hüdranti maas|hydrant down~hydrants down
251|pakiautomaat ümber~pakiautomaati ümber|parcel locker knocked over~parcel lockers knocked over
252|rattahoidja maas~rattahoidjat maas|bike rack flattened~bike racks flattened
253|konteiner ümber~konteinerit ümber|container knocked over~containers knocked over
254|lillekast ümber~lillekasti ümber|flower box knocked over~flower boxes knocked over
255|piknikulaud ümber~piknikulauda ümber|picnic table knocked over~picnic tables knocked over
256|postkast maas~postkasti maas|post box down~post boxes down
257|elektrikapp ümber~elektrikappi ümber|cabinet knocked over~cabinets knocked over
258|müürijupp maas~müürijuppi maas|piece of wall down~pieces of wall down
259|liik linnamööblit lõhutud~liiki linnamööblit lõhutud|kind of furniture broken~kinds of furniture broken
`;

export const DONE = new Map( TXT.trim().split( '\n' ).map( l => { const [ n, et, en ] = l.split( '|' ); return [ + n, { et, en } ]; } ) );

// { text, whole }: what stands behind the number v; whole = the sentence stands alone, without a number
export function doneText( n, v, english ) {

	const s = ( DONE.get( n ) || { et: '', en: '' } )[ english ? 'en' : 'et' ];
	if ( s[ 0 ] === '!' ) return { text: s.slice( 1 ), whole: true };
	const [ one, many ] = s.split( '~' );
	return { text: v === 1 || many === undefined ? one : many, whole: false };

}
