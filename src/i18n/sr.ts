import type { Dict } from '@/i18n/types';

/** Serbian, in the Latin script. */
export const sr: Dict = {
  text: {
    join: '{parts}',

    'msg.welcome':
      'Ti si čuvar doline! Napravi tor na farmi pored kuće ({@B}), a onda uhvati dinosaurusa: uspavaj ga strelicom ({@FIRE}) i povedi ga ({@E}).',
    'msg.lab.studied':
      '🧬 DNK {species:acc} je proučen iz {moves} {moves#provere|provere|provera}! Sada može da se ukršta u laboratoriji.',
    'msg.lab.new':
      '🥚 U laboratoriji je nastalo jaje potpuno nove vrste — „{name}“! Već je u gnezdu.',
    'msg.lab.again': '🥚 Još jedno jaje vrste „{name}“ je u gnezdu!',
    'msg.lab.hatched':
      '🐣 Izlegla se beba nove vrste — „{name}“! Takvu još niko na svetu nije video!',
    'ui.tab.lab': '🧪 Laboratorija',
    'ui.lab.intro':
      'Ovde naučnici proučavaju DNK dinosaurusa. Prouči DNK dve vrste i ukrsti ih: dobićeš jaje POTPUNO NOVE vrste koje nema nigde drugde na svetu!',
    'ui.lab.build': 'Prvo izgradi 🧪 laboratoriju na farmi (otvara se sa 3 ⭐).',
    'ui.lab.study.title': '🧬 Prouči DNK',
    'ui.lab.study.none':
      'Nađi još dinosaurusa u dolini: proučavati možeš samo one koji su u Dinopediji.',
    'ui.lab.studying': '🧬 DNK: {species:emoji} {species}',
    'ui.lab.studied.title': '✅ Proučeni DNK',
    'ui.lab.dnaHelp':
      'Svaki obojeni znak ima tačno jednog druga. Pritiskaj donja polja da menjaš znak, pa pritisni „Proveri“: ✅ — par je tačan, ❌ — nije. Isti znak gore uvek želi istog druga dole!',
    'ui.lab.check': '🔬 Proveri',
    'ui.lab.slot': 'Donje polje {n}',
    'ui.lab.close': 'Zatvori',
    'ui.lab.solved': '🎉 DNK je proučen!',
    'ui.lab.cross.title': '🥚 Ukrsti dve vrste',
    'ui.lab.cross.need': 'Prouči DNK bar dve vrste da bi ih ukrstio.',
    'ui.lab.body': 'Telo od:',
    'ui.lab.parts': 'Glava, kreste, rogovi i rep od:',
    'ui.lab.name': 'Ime nove vrste:',
    'ui.lab.cross.button': '🧪 Napravi jaje — 🪙{coins}',
    'ui.lab.problem.same': 'Izaberi dve različite vrste.',
    'ui.lab.problem.water': 'Morski gmizavac može da se ukrsti samo sa morskim gmizavcem.',
    'ui.lab.problem.coins': 'Treba ti 🪙{coins}.',
    'ui.lab.known': 'Ova vrsta je već otkrivena: „{name}“. Dobićeš još jedno njeno jaje.',
    'ui.lab.jobs': 'Radiće oba posla: {a:emoji} {a} i {b:emoji} {b}.',
    'ui.lab.colors':
      'Ponekad jaje ispadne posebne boje: 🌈 dugina, 💎 kristalna ili 💡 svetleća — takve postoje samo u laboratoriji!',
    'ui.pedia.mine': '🔬 Moja otkrića',
    'ui.pedia.mine.none': 'Još nema. Nove vrste se prave u 🧪 laboratoriji.',
    'ui.pedia.hybrid': 'telo: {body:emoji} {body} · glava: {parts:emoji} {parts}',
    'msg.hatched': 'Iz jajeta se izlegla beba {species:emoji}! Nahrani je u gnezdu.',
    'msg.puzzleSolved': '🎉 Rešeno u {moves} {moves#potez|poteza|poteza}! Zaradio si 🪙{coins}.',
    'msg.materials': 'Rastavio si olupinu: {found}!',
    'msg.gold.range': '🎁 Zlatni sanduk! 🎯 Puška dugog dometa: strelice lete dalje!',
    'msg.gold.cloud':
      '🎁 Zlatni sanduk! 🌫️ Oblak sna: pritisni {@F} — uspavljuje sve u blizini ({darts} {darts#strelica|strelice|strelica}).',
    'msg.gold.nets':
      '🎁 Zlatni sanduk! 🪤 Mreže-zamke ×{n}: pritisni {@T} — postavi je pored staze.',
    'msg.gold.more': '🎁 Zlatni sanduk! 🪤 ×{nets} i 💉 ×{darts}.',
    'msg.colorTag': '{color:emoji} {color}',
    'msg.caught': '{species:emoji} Bravo! {species} {colorTag} sada živi kod tebe!',
    'msg.caughtBaby': '{species:emoji} Bravo! Beba {species:lc} {colorTag} sada živi kod tebe!',
    'msg.caught.build': 'Napravi {item:lc} {item:emoji} na farmi ({@B}).',
    'msg.caught.home': 'Živi {home}.',
    'msg.ride.off': 'Sišao si sa dinosaurusa. Sam će se vratiti u tor 🏡',
    'msg.ride.none':
      'Možeš da jašeš odraslog 🐉 raptora ili 🦕 dugovratog, a da letiš na odraslom 🦅 kecalkoatlu ili pterodaktilu koji živi na farmi.',
    'msg.ride.raptor':
      '{species:emoji} Jašeš raptora! Veoma je brz! Grabljivci te ne plaše. {@R} — siđi.',
    'msg.ride.longneck':
      '{species:emoji} Jašeš dugovratog! Visok je i lako ide kroz vodu! Grabljivci te ne plaše. {@R} — siđi.',
    'msg.ride.quetzal':
      '{species:emoji} Letiš na kecalkoatlu! Drži {@FWD} — poleteće i poneti te iznad šuma, jezera i planina; sa {@RUN} — još više. Pusti — i sam će sleteti. {@R} — siđi.',
    'msg.ride.ptero':
      '{species:emoji} Letiš na pterodaktilu! Drži {@FWD} — poleteće iznad drveća; sa {@RUN} — još više. Pusti — i sam će sleteti. {@R} — siđi.',
    'msg.fly.up': '🌤️ U nebo! Dole je sve tako malo. Pusti {@FWD} da sletiš.',
    'msg.fly.down': '🌿 Meko smo sleteli. {@FWD} — ponovo u nebo.',
    'msg.fly.nets':
      '🕸️ Krivolovci su razapeli mreže iznad Mračnog grada! Letač je skrenuo i sleteo. Idi tamo peške.',
    'msg.fly.water': '🏝️ Na vodu se ne može sleteti — leti do obale.',
    'msg.fly.landFirst': '🌤️ Prvo sleti ({@E}): sa neba strelice, oblaci i mreže ne rade.',
    'msg.darts.box': '📦 U kutiji je {n} {n#strelica|strelice|strelica}!',
    'msg.berry': 'Našao si bobice 🍓 — hrana za biljojede 🥕',
    'msg.meat': 'Našao si meso 🍖 — hrana za mesojede',
    'msg.trap.placed': '🪤 Mreža je postavljena. Čekaj da biljojed prođe pored nje!',
    'msg.city.enter':
      '🏕️ Dobro došao u istraživački kamp! Ovde je pet šatora: zagonetke, zadaci, prodavnica, gnezdo i Dinopedija.',
    'msg.shop.noCoins': 'Nemaš dovoljno novčića: treba 🪙{price}. Reši zagonetku!',
    'msg.outfit.bought': 'Nova odeća! Izgledaš odlično 😎',
    'msg.outfit.wear': 'Presvukao si se 👕',
    'msg.shop.meat': 'Kupio si 🍖 ×3!',
    'msg.shop.veg': 'Kupio si 🥕 ×3!',
    'msg.shop.feast': 'Kupio si 🥩 veliki obrok!',
    'msg.shop.darts': 'Kupio si 💉 20 strelica!',
    'msg.shop.metal': 'Kupio si 🔩 ×3 metala!',
    'msg.shop.land': '🗺️ Farma je porasla! Sada ima mesta za nove torove i leje.',
    'msg.shop.landMax': '🗺️ Farma je već najveća.',
    'msg.shop.landLocked': '🗺️ Zemlja se prodaje kada farma ima {stars} ⭐.',
    'msg.farm.grew': '🗺️ I farma je porasla: ima mesta za nove torove!',
    'msg.star': '⭐ Farma je dobila {stars}. zvezdu!',
    'msg.star.opened': 'Sada možeš da gradiš: {items:list}.',
    'msg.build.locked': '{item:emoji} se otvara kad farma ima {stars} ⭐.',
    'msg.build.cost': 'Za „{item}” treba {cost}.',
    'msg.built': '{item:emoji} Napravljeno: {item}!',
    'msg.built.inPen': 'Bolje je stavi u tor!',
    'msg.demolished': '🧹 Uklonio si: {item:emoji} {item}. Sve se vratilo: {cost}.',
    'msg.dino.moved': '🔁 {species:emoji} {species} se preselio u {item:emoji} {item:lc} br. {n}.',
    'msg.dino.noMove': 'U drugom toru za njega nema mesta.',
    'msg.moved':
      '✋ Pomerio si: {item:emoji} {item}. Svi koji su bili unutra i sve što je tu stajalo preselili su se zajedno.',
    'msg.feeder.full': 'Hranilica je puna {food}!',
    'msg.feeder.noVeg': 'Nema 🥕! Uberi šargarepu u leji, bobice 🍓 u šumi ili kupi u prodavnici.',
    'msg.feeder.noFood':
      'Nema 🍖! Upecaj ribu u jezercetu, nađi meso u šumi ili kupi u prodavnici.',
    'msg.feeder.put': 'Stavio si u hranilicu {food} ×{n}. Dinosaurusi će jesti kad ogladne.',
    'msg.garden.growing': '🥕 Šargarepa još raste. Navrati kasnije!',
    'msg.garden.picked': 'Ubrao si šargarepu 🥕 ×{n}!',
    'msg.pond.growing': '🐟 Ribice još nisu porasle.',
    'msg.pond.caught': 'Upecao si ribu 🐟 ×{n}! To je hrana za mesojede 🍖.',
    'msg.kassa.empty': '🎟️ Blagajna je za sada prazna. Čekamo posetioce!',
    'msg.kassa.taken': '🎟️ Uzeo si zaradu: 🪙{coins}! Ukupno posetilaca: {visitors}.',
    'msg.incubator.eggs': '🥚 Inkubator greje jaja: {n}. Izleći će se sama!',
    'msg.incubator.empty':
      '🥚 Inkubator je prazan. Jaja donosi farma: srećan par u toru, pastir ili laboratorija — a nalaze se i u starim gnezdima. Inkubator će ih zagrejati.',
    'msg.incubator.hatched': '🥚 U inkubatoru se izlegla beba {species:emoji}!',
    'msg.job.egg': '🐕 Pastir {finder:emoji} je našao jaje {species:emoji} u dolini!',
    'msg.breed': '💕 Dva {species:emoji} su snela jaje! {colorTag} U gnezdu je.',
    'msg.breed.color': 'Ono je {color:emoji} {color}!',
    'msg.grownFarm': 'Bravo! {species:emoji} {species} je porastao na farmi!',
    'msg.grown': 'Bravo! {species:emoji} {species} je porastao!',
    'msg.feed.adult': '{species:emoji} je već odrastao i sit!',
    'msg.feed.noVeg': 'Nema 🥕! Nađi bobice 🍓 u šumi, uberi šargarepu ili kupi u prodavnici.',
    'msg.feed.noFood': 'Nema 🍖! Nađi meso u šumi, upecaj ribu ili kupi u prodavnici.',
    'msg.feed.yum': 'Njam-njam! {species:emoji} je pojeo poslasticu.',
    'msg.farmGift':
      '🏡 Sada imaš farmu pored kuće! Poklon za prvi tor: 🪙10 i 🪵8. Pritisni {@B} da gradiš.',
    'msg.quest.waiting': '{person:emoji} {person} čeka: {quest} ({have} od {need}).',
    'msg.quest.thanks': '{person:emoji} {person}: „Hvala!” Nagrada: {reward}.',
    'msg.box.empty': 'Kutija je prazna. Navrati ovde kasnije!',
    'msg.debris.empty': 'Ovde je već sve rastavljeno.',
    'msg.dark.locked':
      '🏯 Mračni grad krivolovaca. Kapija je zaključana! Gradi farmu — sa pet zvezdica ⭐ put će se otvoriti.',
    'prompt.page': '{@E} — podigni stranicu starog dnevnika 📖',
    'msg.diary.found':
      '📖 Našao si stranicu {n} od {total} dnevnika nestale ekspedicije: „{title}”. Pročitaj je u rancu (klikni na svoje stvari gore).',
    'msg.diary.done':
      '📖 Svih 16 stranica je pronađeno! Sada u rancu možeš da pročitaš celu priču o nestaloj ekspediciji.',
    'ui.diary': '📖 Dnevnik nestale ekspedicije',
    'ui.diary.count': 'Pronađeno stranica: {n} od {total}',
    'ui.diary.none':
      'Stranice starog dnevnika leže u drevnim ruševinama i napuštenim laboratorijama. Zaviri unutra i pritisni {@E} kod 📖!',
    'ui.diary.missing': 'Još nije pronađena',
    'ui.diary.back': '← Sve stranice',
    'ui.diary.page': 'Stranica {n}',
    'ui.nature': '🌿 Mirine beleške o biljkama',
    'ui.nature.intro':
      'Mira zna svaku biljku. Evo šta je zapisala o čudnim stvarima koje rastu i leže u dolini.',
    'nature.ginkgo.title': 'Ginko',
    'nature.ginkgo.text':
      'Drvo sa listovima kao male lepeze. Ginko je rastao kada su hodali prvi dinosaurusi, i raste i danas. U jesen njegovi listovi postanu jarko zlatni.',
    'nature.magnolia.title': 'Magnolija',
    'nature.magnolia.text':
      'Jedno od prvih drveća sa cvetovima! Pre cveća ceo svet je bio zelen. Bube su dolazile na magnolije mnogo pre nego što su se pojavile pčele.',
    'nature.araucaria.title': 'Araukarija',
    'nature.araucaria.text':
      'Njene grane rastu u krugovima, kao kišobrani složeni jedan iznad drugog na visokom stablu. Dugovrati dinosaurusi su dosezali do njenih bodljikavih listova.',
    'nature.sequoia.title': 'Sekvoja',
    'nature.sequoia.text':
      'Džin sa debelom crvenom korom. Sekvoje su među najvišim drvećem na Zemlji, a neke koje rastu danas starije su od 3000 godina.',
    'nature.treeFern.title': 'Drvolika paprat',
    'nature.treeFern.text':
      'Paprat visoka kao drvo! Njeni listovi su dugi i perasti, kao velika pera. Drvolike paprati su starije od dinosaurusa.',
    'nature.cycad.title': 'Cikas',
    'nature.cycad.text':
      'Liči na palmu kojoj je stablo ananas, ali uopšte nije palma. Dinosaurusi biljojedi su mnogo voleli da grickaju cikase.',
    'nature.horsetail.title': 'Rastavić',
    'nature.horsetail.text':
      'Visoke zelene stabljike sa tamnim prstenovima, rastu pored vode. Davno su njihovi rođaci rasli visoki kao kuća.',
    'nature.lepidodendron.title': 'Lepidodendron',
    'nature.lepidodendron.text':
      'Džinovska drevna biljka. Njeno stablo je prekriveno ljuspicama u obliku rombova, kao koža zmije. Rasla je u močvarama još pre dinosaurusa.',
    'nature.prototaxites.title': 'Prototaksites',
    'nature.prototaxites.text':
      'Ovi sivi stubovi nisu drveće, već ogromne gljive iz vremena kada drveća uopšte nije bilo. Neke su bile više od žirafe.',
    'nature.ammonite.title': 'Amonit',
    'nature.ammonite.text':
      'Spiralna školjka koja se pretvorila u kamen. Amoniti su bili morske životinje sa pipcima. Ako nađeš amonit, ovde je nekada bilo more!',
    'nature.amber.title': 'Ćilibar',
    'nature.amber.text':
      'Zlatni kamen od stare smole drveća. Ponekad se unutra zaglavi sićušni insekt ili listić i ostane tamo milionima godina.',
    'nature.fossils.title': 'Fosili',
    'nature.fossils.text':
      'Kosti, školjke i otisci listova koji su se polako pretvorili u kamen. Zahvaljujući fosilima znamo koje su životinje i biljke živele davno.',
    'nature.standingStones.title': 'Uspravno kamenje',
    'nature.standingStones.text':
      'Staro mahovinasto kamenje postavljeno uspravno, ponekad u krugu. Ko ga je ovde postavio? Mira je zapisala: „Zagonetka za neki drugi dan.“',
    'nature.volcano.title': '🌋 Vulkan se probudio!',
    'nature.volcano.text':
      'Videli smo to svojim očima: planina je zatutnjala, iz kratera je uvis poletela užarena lava, niz padine su potekli svetleći potoci, a sivi pepeo je padao kao sneg. U vreme dinosaurusa vulkana je bilo jako mnogo. Neki su izlivali toliko lave da je prekrivala zemlje velike kao cela država, a njihov pepeo je godinama zamračivao nebo. Lava je toplija od bilo koje vatre, oko 1000 stepeni, pa smo gledali samo izdaleka. Mira je zapisala: „Zemlja se ovde još pravi.“',
    'diary.title.1': 'Dan 1. Stigli smo',
    'diary.text.1':
      'Stari kamion se zaustavio na ivici doline, i nismo mogli da verujemo svojim očima. Nas je petoro: profesorka Lina Vejl, naša vođa; Tom, koji crta mape; Mira, koja zna svaku biljku; kuvar Bo i ja, Sem, koji pišem ovaj dnevnik. Dole hodaju pravi, živi dinosaurusi!',
    'diary.title.2': 'Naš dom u ruševinama',
    'diary.text.2':
      'Na ivici šume našli smo drevne kamene ruševine, starije nego što iko pamti, sa kamenim glavama dinosaurusa kraj ulaza. Nastanili smo se u njima, pokrili ih krovovima od dasaka i u svaku stavili sanduk sa strelicama — onim uspavljujućim, koje nikoga ne bole. Lina kaže da naučnik nikada ne sme da povredi životinju. Ceo dan nas je posmatrao triceratops i kijao kad je Bo pržio luk.',
    'diary.title.3': 'Tomova velika mapa',
    'diary.text.3':
      'Tom je hodao deset dana i vratio se sa velikom mapom. Dolina je mnogo veća nego što smo mislili: snežne planine, vrele pustinje, močvare gde noću pevaju žabe i vulkan koji u mraku svetli crveno.',
    'diary.title.4': 'Prva laboratorija',
    'diary.text.4':
      'Napravili smo laboratoriju sa staklenim epruvetama. Mira je otkrila da svaka vrsta dinosaurusa ima svoj DNK — kao recept zapisan sićušnim slovima. Da se recepti ne bi izgubili, Lina je svaku epruvetu zaključala zagonetkom koju može da otvori samo pametna glava.',
    'diary.title.5': 'Jaje u starom gnezdu',
    'diary.text.5':
      'Sinoć je Bo pratio niz sićušnih tragova i među korenjem našao staro gnezdo. Tamo je, među polomljenim ljuskama, ležalo jedno celo jaje — sa zlatnim pegicama, još toplo i nije ličilo ni na jedno jaje koje smo videli! Mira kaže da je to retko jaje: unutra spava dinosaurus koji se rađa veoma, veoma retko. Ko ga je ostavio ovde i zašto samo jedno?',
    'diary.title.6': 'Još retkih jaja',
    'diary.text.6':
      'Našli smo već sedam retkih jaja. Kriju se u starim gnezdima daleko od staza, a jedno je Lina našla noću kod starog uspravnog kamenja — baš tamo kuda su kao da pokazivale zvezde iznad njega. Mira misli da ih čuva sama dolina. Tom misli da je to šala. A ja mislim da je to malo čarolije.',
    'diary.title.7': 'Krivolovci!',
    'diary.text.7':
      'Loše vesti: u dolini su se pojavili logori krivolovaca. Hoće da hvataju dinosauruse i da ih prodaju. Sakrili smo laboratorije duboko u divljini, daleko jednu od druge, da ih krivolovci nikada ne nađu sve.',
    'diary.title.8': 'Laboratorije svuda',
    'diary.text.8':
      'Sada laboratorija ima u skoro svakom kutku doline: u džungli, u snegu, kod vulkana. U svakoj u epruveti mirno spava redak dinosaurus. Neke zagonetke su toliko teške da su čak i Lini potrebne dve šolje čaja da ih reši.',
    'diary.title.9': 'Velika oluja',
    'diary.text.9':
      'Velika oluja je polomila krovove od dasaka koje smo stavili na stare ruševine. Unutra je pljuštala kiša, a drevni zidovi su počeli da se ruše. Niko nije povređen, a posle oluje nad dolinom se pojavila ogromna duga. Bo je rekao da se to dolina izvinjava.',
    'diary.title.10': 'Mirino otkriće',
    'diary.text.10':
      'Mira je kroz lupu pogledala ljusku retkog jajeta. Sa unutrašnje strane su sićušna slova, starija od bilo koje knjige! Zajedno smo pročitali: „Svetlo se vraća kada se neko brine o dolini.”',
    'diary.title.11': 'Ogromne kosti',
    'diary.text.11':
      'Tom je u travi našao ogromne kosti, veće od našeg kamiona. Pored njih je stajao krug od kamenja. Na najvećem kamenu neko je nacrtao jaje sa zvezdama svuda oko njega, baš kao zvezde iznad starog kamenja noću. Neko je znao za retka jaja davno, davno pre nas.',
    'diary.title.12': 'Razgovor kraj vatre',
    'diary.text.12':
      'Dugo smo sedeli kraj vatre. Ako retkim jajima treba čuvar, onda čuvar mora da živi ovde i da se brine o dinosaurusima: da ih hrani, gradi im torove i čuva ih od krivolovaca. Ali ko će to biti?',
    'diary.title.13': 'Polarna svetlost',
    'diary.text.13':
      'Noćas je u snegu nebo postalo zeleno i ljubičasto, a svetla su igrala kao zavese na vetru. Lina je dugo ćutala. Onda je rekla: „Sutra idemo dalje. Iza planina je mesto gde svetlo počinje.”',
    'diary.title.14': 'Pakovanje',
    'diary.text.14':
      'Nosimo samo ono što možemo da ponesemo. Ostavljamo ruševine u kojima smo živeli, laboratorije, sanduke sa strelicama i epruvete sa usnulim dinosaurusima. Onome ko dođe posle nas biće potrebniji nego nama.',
    'diary.title.15': 'Zbogom, dolino',
    'diary.text.15':
      'Polazimo u zoru. Da nas isprati došao je triceratops — baš onaj koji je kijao od Boovog luka. Mislim da je sve razumeo. Stranice ovog dnevnika ostavljam u drevnim ruševinama i našim laboratorijama, da ih novi čuvar nađe jednu po jednu.',
    'diary.title.16': 'Novom čuvaru',
    'diary.text.16':
      'Ako si našao sve stranice, onda si ti novi čuvar doline. Brini o dinosaurusima, rešavaj zagonetke i traži retka jaja u starim gnezdima i pod zvezdama. Možda ćeš jednog dana naći mesto gde svetlo počinje. Tamo ćemo te čekati. — Sem, Lina, Tom, Mira i Bo',
    'map.title.1': 'Kako crtam mape',
    'map.text.1':
      'Sever je uvek gore, voda plava, planine braon. Moj kompas je star, ali pošten. Ako se izgubiš, popni se više i potraži dim našeg logora.',
    'map.title.2': 'Šuma',
    'map.text.2':
      'U šumi je hlad i svežina, a pod nogama mekana mahovina. Ovde pasu biljojedi: plašljivi su, pa priđi tiho, sa vetrom u lice.',
    'map.title.3': 'Livada',
    'map.text.3':
      'Sa livade se vidi daleko, daleko. Krda ovde idu zajedno: mladunci u sredini, odrasli oko njih. Tako se niko ne plaši.',
    'map.title.4': 'Džungla',
    'map.text.4':
      'U džungli je toplo i vlažno, a sa lišća stalno kaplje. Noću ovde svetle pečurke. Mira kaže da to nije čarolija, nego sićušna živa svetla.',
    'map.title.5': 'Pustinja',
    'map.text.5':
      'Danju je pesak vruć kao Boov tiganj, a noću je hladno. Kosti se dobro čuvaju u pustinji: vetar oduva pesak i one se same pokažu.',
    'map.title.6': 'Močvara',
    'map.text.6':
      'U močvari noge tonu, ali ovde žive žabe velike kao jastuci. Rastavići su viši od moje glave. Gazi po busenima!',
    'map.title.7': 'Četinarska šuma',
    'map.text.7':
      'U četinarskoj šumi miriše smola. Jele i bori su veoma stara drveća: njihove šišarke su videle prve dinosauruse. Zimi je ovde najtiše.',
    'map.title.8': 'Stene i planine',
    'map.text.8':
      'U planinama vetar duva na mahove, a kamenje se kotrlja nadole. Odozgo se vidi pola doline: odavde sam nacrtao najviše mapa.',
    'map.title.9': 'Sneg',
    'map.text.9':
      'U snegu je hladno, a mraz crta šare po ivicama mojih naočara. Noću nad snegom ponekad bude polarna svetlost: zelene trake preko celog neba.',
    'map.title.10': 'Vulkan',
    'map.text.10':
      'Zemlja je ovde topla, a u pukotinama svetli lava. Do same lave ne smeš da priđeš, ali izdaleka je prelepo. Vulkani stvaraju novu zemlju.',
    'map.title.11': 'Jezera',
    'map.text.11':
      'Voda u jezerima je čista i hladna. U zoru nad njom leži magla. Ako dugo sediš tiho, i najveći divovi dođu da piju.',
    'map.title.12': 'Reke',
    'map.text.12':
      'Reke teku od planina do jezera. Preko širokih smo napravili mostove, a uske možeš pregaziti. Lišće koje pluta pokazuje kuda voda teče.',
    'map.title.13': 'Tragovi',
    'map.text.13':
      'Po tragovima se vidi ko je prošao: tri prsta su lovac na dve noge, okrugle rupe ogromni dugovrati. Prati tragove i naći ćeš krdo.',
    'map.title.14': 'Krda',
    'map.text.14':
      'Biljojedi vole društvo. Ako vidiš jednog, u blizini ih ima još. Dozivaju se brujanjem, kao velike trube.',
    'map.title.15': 'Lovci',
    'map.text.15':
      'Mesojedi su radoznali i brzi. Ne beži od njih pravo: bolja je strelica za spavanje. Lina nas je učila: nikoga ne povređujemo, samo ga uspavamo na kratko.',
    'map.title.16': 'Nebo',
    'map.text.16':
      'Iznad doline lete pterosaurusi. Oni nisu dinosaurusi, nego njihovi susedi: leteći gmizavci sa kožnim krilima. Odozgo vide sve, baš kao ja na planini.',
    'map.title.17': 'Duboka voda',
    'map.text.17':
      'U velikim jezerima žive morski gmizavci. Dišu vazduh, kao kitovi, i izranjaju da udahnu. Gledaj krugove na vodi!',
    'map.title.18': 'Noć',
    'map.text.18':
      'Dolina noću ne spava: zriču cvrčci i lete svitci. A stari kamenovi na livadama pokazuju sazvežđa, ako im dođeš noću.',
    'map.title.19': 'Vreme',
    'map.text.19':
      'Ovde ne pada kiša često, ali posle kiše na nebu je duga. Uvek obeležim na mapi gde je stajala, tek onako, za sreću.',
    'map.title.20': 'Kamene glave',
    'map.text.20':
      'Na ulazima u stare ruševine stoje kamene glave dinosaurusa. Nikada nismo saznali ko ih je isklesao. Možda ćeš ti saznati?',
    'map.title.21': 'Ćilibar i fosili',
    'map.text.21':
      'Ćilibar je stara smola koja se stvrdnula. Ponekad je u njemu zarobljena mušica ili listić. A fosili su tragovi života koji su se pretvorili u kamen.',
    'map.title.22': 'Logori lovokradica',
    'map.text.22':
      'Na mapi sam obeležio logore sa kavezima. Lovokradice se boje hrabrih ljudi i beže. Oslobodi zarobljenike i stavi kvačicu pored logora.',
    'map.title.23': 'Mračni grad',
    'map.text.23':
      'Na ivici doline stoji Mračni grad. Crtao sam ga samo izdaleka. Tamo drže najvećeg diva od svih; idi tamo kad skupiš sve što ti treba.',
    'map.title.24': 'Prazna ivica mape',
    'map.text.24':
      'Ovu mapu nisam završio: iza planina ima mesta gde još nisam bio. Uzmi olovku i dovrši je sam. Dobrom kartografu nikad nije dosadno! — Tom',
    'prompt.map': '{@E} — pročitaj Tomovu mapu 🗺️',
    'msg.map.found':
      '🗺️ Našao si Tomovu mapu {n} od {total}: „{title}“. Pročitaj belešku na njoj u rancu.',
    'msg.map.again': '🗺️ Ovu mapu si već pročitao: „{title}“. Nalazi se u rancu.',
    'msg.map.done':
      '🗺️ Skupio si svih {total} Tomovih mapa! Sada poznaješ dolinu kao pravi kartograf.',
    'ui.maps': '🗺️ Tomove mape',
    'ui.maps.intro':
      'Tom je kartograf ekspedicije. Njegove mape vise na zidovima starih stanica i laboratorija. Priđi mapi i pritisni E.',
    'ui.maps.count': 'Pronađeno {have} od {total}',
    'msg.place.bones':
      '🦴 Ogromne kosti u travi! Dinosaurus koji je ovde živeo bio je veći od kuće. Ko bi to mogao da bude?',
    'msg.place.stones':
      '🗿 Krug od drevnog uspravnog kamenja. Na jednom od njih neko je urezao jaje sa zvezdama svuda oko njega...',
    'msg.place.camp':
      '🎒 Napušten logor: nakrivljen šator, ugašena vatra, sanduci. Ovde se zaustavila nestala ekspedicija!',
    'msg.place.nest': '🪺 Stara gnezda sa razbijenim ljuskama. Neko se ovde izlegao davno, davno.',
    'msg.buddy.along':
      '🐾 {species:emoji} {species} ide sa tobom! Nanjušiće sanduke, stranice dnevnika i tajanstvena mesta. Hrani ga da raste (E pored njega).',
    'msg.buddy.home': '🏡 {species:emoji} {species} je otrčao kući, u svoj tor.',
    'msg.buddy.fed':
      '😋 {species:emoji} {species} je rado pojeo! Još {left} {left#obrok|obroka|obroka} i porašće.',
    'msg.buddy.grew':
      '🎉 {species:emoji} {species} je porastao! Kakvog velikog prijatelja sada imaš.',
    'msg.buddy.noVeg': 'U ambaru nema šargarepe 🥕. Uberi je u bašti ili kupi u gradu.',
    'msg.buddy.noFood': 'U ambaru nema mesa 🍖. Upecaj ribu u ribnjaku ili kupi meso u gradu.',
    'msg.buddy.sniff':
      '🐾 {species:emoji} {species} njuši vazduh… i trči napred: tamo ima nešto {what}! Traži 🐾 na kompasu.',
    'msg.buddy.friends': '💕 {species:emoji} {species} je sreo svoje i jako se raduje!',
    'msg.photo.dino':
      '📷 Škljoc! Fotografija: {species:emoji} {species}. Nalazi se u albumu u rancu 🎒.',
    'msg.photo.sleep':
      '📷 Škljoc! {species:emoji} {species} tako slatko spava na fotografiji. Pst!',
    'msg.photo.seen':
      '📷 Škljoc! Fotografija: {species:emoji} {species}! Sada Dinopedija ima njegovu sliku: viđen, ali još nije uhvaćen.',
    'msg.photo.view':
      '📷 Škljoc! Lep pogled. Da snimiš dinosaurusa, stavi ga u sredinu okvira, bliže od 35 m.',
    'msg.photo.full': '📷 Album je pun ({n} fotografija). Obriši neke u rancu 🎒 da bude mesta.',
    'msg.mark.full': '🗺️ Na mapi već ima {n} oznaka. Skloni jednu da postaviš novu.',
    'prompt.buddy': '{@E} — {species:emoji} {species}, tvoj prijatelj: nahrani ga, kartica',
    'ui.dino.buddy': '🐾 Povedi sa sobom',
    'ui.dino.buddyOff': '🏡 Vrati na farmu',
    'ui.dino.buddyNow': '🐾 Šeta sa tobom. Dok jašeš, čeka na farmi.',
    'ui.dino.feed': '😋 Nahrani ga {food}',
    'ui.dino.noBuddy.water': '🌊 Živi u vodi ili leti — ne može da šeta sa tobom.',
    'ui.dino.noBuddy.big':
      '🦕 Prevelik je da šeta sa tobom: možeš povesti samo mladunce i male dinosauruse.',
    'ui.dino.noBuddy.pen': '🏠 Prvo ga smesti u tor.',
    'prompt.trail': '{@E} — prouči tragove 🐾',
    'msg.trail':
      '🐾 Ovo su tragovi: {species:emoji} {species}! Vode do krda — prati 🎯🐾 na kompasu.',
    'prompt.place.stones': '{@E} — pogledaj izbliza drevno kamenje 🗿',
    'prompt.place.bones': '{@E} — sastavi ogroman kostur 🦴',
    'prompt.place.camp': '{@E} — pretraži logor ekspedicije 🎒',
    'prompt.place.nest': '{@E} — pogledaj jaja u starim gnezdima 🪺',
    'msg.open.riddle': '🗿 Na kamenju su uklesana slova. To je zagonetka o dinosaurusu! Ko je to?',
    'msg.open.stars':
      '✨ Noću kamenje pokazuje na zvezde. Nacrtaj dinosaurusa koji se krije na nebu!',
    'msg.open.nest': '🪺 Jaja u starim gnezdima su sva ista… ali jedno nije! Pronađi ga.',
    'msg.solved.riddle':
      '🗿 Tačno, to je {species:emoji} {species}! Kamenje pokazuje put do njegovog doma: traži 🎯 na kompasu. +{coins} 🪙',
    'msg.solved.riddleKnown':
      '🗿 Tačno, to je {species:emoji} {species}! Već je u tvojoj Dinopediji. +{coins} 🪙',
    'msg.solved.stars':
      '✨ Zvezde su zasijale: to je {species:emoji} {species}! A kod kamenja u travi nešto svetli… retko jaje 🥚✨! Već je u gnezdu.',
    'msg.solved.nest':
      '🪺 Oštro oko! Ispod drugačijeg jajeta ležalo je pravo, još toplo 🥚. Već je u gnezdu.',
    'msg.solved.stash':
      '🎒 Ekspedicija je ostavila skrovište u sanducima: +{metal} 🔩 i +{planks} 🪵! Na poklopcu je Sem napisao: „Onome ko dođe posle nas.“',
    'msg.solved.done': 'Ovde si već sve rešio.',
    'msg.solved.night': '🗿 Kamenje sada ćuti. Ali noću, kad izađu zvezde, pokazaće ti još nešto…',
    'ui.field.place.stones': '🗿 Zagonetka drevnog kamenja',
    'ui.field.place.stars': '✨ Zvezde nad kamenjem',
    'prompt.tree': '{@E} — poseci drvo 🪓',
    'prompt.vein': '{@E} — kopaj rudu ⛏️',
    'prompt.vein.gold': '{@E} — kopaj zlatnu žicu ⛏️✨',
    'msg.chop':
      '🪓 Pazi! Drvo pada: 🪵 +{n} {n#daska|daske|dasaka}. Ostao je panj, a za tri dana izraste novo drvo.',
    'msg.ore': '⛏️ Iskopao si rudu: 🔩 +{n} metala! Žica ponovo izraste za dan.',
    'msg.ore.gold': '⛏️✨ Zlatna žica! 🔩 +{n} metala i 🪙 +{coins}! Ponovo izraste za dan.',
    'msg.noPickaxe': '⛏️ Za kopanje rude treba ti pijuk. Prodaje se u šatoru-prodavnici u kampu.',
    'msg.shop.pickaxe': '⛏️ Kupio si pijuk! Sada kopaj rudu u rudnicima u stenama.',
    'msg.shop.pickaxeHave': '⛏️ Pijuk već imaš.',
    'guide.planks':
      'Za „{item}” {item:emoji} nedostaje {n} 🪵 dasaka: poseci drveće sekirom 🪓 — stani pored drveta i pritisni {@E}',
    'prompt.dig': '{@E} — kopaj ovde ⛏️',
    'ui.journal.tab.finds': '🦴 Nalazi',
    'ui.finds.intro':
      'Sve što si iskopao, sa pričom o svakom nalazu. Razbijenih nalaza ovde nema: odnela ih je lopata.',
    'ui.finds.none':
      'Još ništa. Svako mesto iskopavanja ⛏️ krije nešto: kosti, fosile, ćilibar ili izgubljenu stvar ekspedicije.',
    'ui.finds.skeletons': '🦴 Kosturi',
    'ui.finds.fossils': '🐚 Fosili',
    'ui.finds.amber': '🟠 Ćilibar',
    'ui.finds.items': '🧭 Izgubljene stvari ekspedicije',
    'ui.finds.count': '{n} od {all}',
    'ui.finds.bones': 'Pronađeno kostiju: {n} od 5 · na kosturu u muzeju: {m}',
    'ui.finds.unknown': 'Životinja koju još nisi sreo',
    'ui.finds.notYet': '❔ Još skriveno u zemlji: {n}',
    'skeleton.fact.trex':
      'Samo njegova lobanja duga je koliko je visok odrastao čovek, a zubi su mu bili dugi kao banane.',
    'skeleton.fact.longneck':
      'Pršljenovi njegovog vrata iznutra su šuplji, puni vazdušnih komorica kao sunđer: laki, ali čvrsti.',
    'skeleton.fact.raptor':
      'Pogledaj drugi prst na nozi: na njemu je velika povijena kandža koju je dok trči držao podignutu od zemlje.',
    'skeleton.fact.triceratops':
      'Njegova lobanja sa okovratnikom jedna je od najvećih lobanja svih kopnenih životinja, duža od kauča.',
    'skeleton.fact.ptero':
      'Celo njegovo krilo drži se na jednom veoma dugom prstu: četvrtom prstu ruke.',
    'skeleton.fact.ankylo': 'Buzdovan na repu čine srasle kosti, a kraj repa bio je krut kao štap.',
    'skeleton.fact.spino':
      'Visoki trnovi na njegovim leđima su kosti duge kao odrastao čovek: na njima je stajalo veliko jedro.',
    'skeleton.fact.iguanodon':
      'Njegov palac završava se oštrim šiljkom. Prvi naučnici su mislili da je to rog na nosu!',
    'skeleton.fact.gallimimus':
      'Ima lake kosti i duge noge, kao noj: jedan od najbržih trkača svog vremena.',
    'skeleton.fact.maiasaura':
      'Pronađena su cela gnezda sa njegovim jajima i mladuncima zajedno: ime mu znači „gušter dobra majka“.',
    'skeleton.fact.stegosaurus':
      'Njegove ploče nisu bile spojene sa kičmom: stajale su u debeloj koži.',
    'skeleton.fact.allosaurus':
      'Lobanja mu je bila laka, sa velikim otvorima između kostiju, a čeljusti je mogao da otvori veoma široko.',
    'skeleton.fact.microraptor':
      'Imao je duga pera i na rukama i na nogama: četiri krila za jedrenje između drveća.',
    'skeleton.fact.pachy': 'Vrh njegove lobanje je kupola od pune kosti debela kao velika knjiga.',
    'skeleton.fact.deinonychus':
      'Ime mu znači „strašna kandža“: kandža na nozi bila je duga kao dečja šaka.',
    'skeleton.fact.troodon':
      'Za svoju veličinu imao je jedan od najvećih mozgova među dinosaurusima i velike oči za gledanje u sumrak.',
    'skeleton.fact.quetzal':
      'Kada stoji na zemlji, visok je kao žirafa, a krila su mu široka kao mali avion.',
    'skeleton.fact.rhampho': 'Imao je dug rep sa malim rombom na kraju, kao zmaj od papira.',
    'skeleton.fact.styraco':
      'Iz ivice njegovog okovratnika raste šest dugih šiljaka, a na nosu jedan veliki rog.',
    'skeleton.fact.plesio':
      'Njegova četiri peraja sastoje se od mnogo malih koščica prstiju, kao ruka u veslu.',
    'skeleton.fact.mosa': 'Imao je drugi red zuba na nepcu da drži klizav plen.',
    'skeleton.fact.ichthyo':
      'Oči su mu bile velike kao tanjiri, držane prstenom od koščica, da bi video u tamnoj dubini.',
    'skeleton.fact.protocera':
      'Njegova lobanja ima kljun kao papagaj i mali okovratnik, ali pravih rogova nema.',
    'skeleton.fact.oviraptor':
      'Jedan kostur pronađen je kako sedi na gnezdu sa raširenim rukama nad jajima, da ih greje.',
    'skeleton.fact.carno':
      'Iznad očiju mu štrče dva debela roga, a ruke su mu još sitnije od T-reksovih.',
    'skeleton.fact.argentino':
      'Jedan njegov pršljen viši je od odraslog čoveka. Možda je to najteža životinja koja je ikad hodala.',
    'skeleton.fact.paraso':
      'Njegova duga kresta je šuplja koštana cev, a vazduh iz nosa prolazio je kroz nju kao kroz trubu.',
    'skeleton.fact.baryonyx':
      'Čeljusti su mu duge i uske kao kod krokodila, a u stomaku su mu našli riblje krljušti.',
    'skeleton.fact.edmonto':
      'Imao je stotine malih zuba gusto složenih kao rende za mlevenje tvrdih biljaka.',
    'skeleton.fact.diplodocus': 'Njegov rep ima oko 80 kostiju i na kraju je tanak kao bič.',
    'skeleton.fact.compy': 'Ceo njegov kostur stao bi na veliki tanjir: bio je veličine kokoške.',
    'skeleton.fact.dilopho':
      'Na glavi mu jedna pored druge stoje dve tanke koštane kreste, kao dve polovine lepeze.',
    'skeleton.fact.cryolopho':
      'Kresta mu ide poprečno preko glave, ne uzduž, kao češalj, a živeo je na Antarktiku.',
    'skeleton.fact.leaellyna':
      'Imao je veoma velike oči za duge polarne noći, kada sunce nedeljama nije izlazilo.',
    'skeleton.fact.edmontonia':
      'Iz ramena mu napred štrče veliki koštani šiljci, a leđa su mu prekrivena koštanim pločama.',
    'skeleton.fact.therizino':
      'Kandže na rukama bile su mu duge kao bejzbol palica, ali je bio miroljubivi biljojed.',
    'skeleton.fact.giganoto':
      'Lobanja mu je duža čak i od T-reksove, ali uža, sa zubima kao sečiva noža.',
    'skeleton.fact.deinosuchus':
      'Krokodil kome je sama lobanja bila duga koliko je visok odrastao čovek.',
    'skeleton.fact.archelon':
      'Najveća morska kornjača ikada: oklop joj je bio dug kao auto, od proširenih rebara.',
    'skeleton.fact.repenomamus':
      'Krznena životinja velika kao jazavac. Jedan je pronađen sa malim dinosaurusom u stomaku!',
    'skeleton.fact.koolasuchus':
      'Ogroman vodozemac sa pljosnatom širokom lobanjom, kao džinovski daždevnjak na dnu.',
    'skeleton.fact.beelzebufo':
      'Žaba velika kao lopta za plažu, sa širokom koštanom glavom i ogromnim ustima.',
    'skeleton.fact.estesia':
      'Gušter sa žlebovima na zubima: možda je kroz njih tekao otrov, kao kod nekih današnjih guštera.',
    'skeleton.fact.tyrannotitan':
      'Džinovski mesojed iz Južne Amerike sa ogromnim ramenima i kratkim jakim rukama.',
    'skeleton.fact.amargasaurus':
      'Iz pršljenova vrata mu rastu dva reda dugih bodlji, kao ograda duž vrata.',
    'skeleton.fact.kentrosaurus': 'Ploče na prednjem delu leđa prema repu prelaze u oštre šiljke.',
    'skeleton.fact.nigersaurus':
      'Usta su mu široka i ravna kao usisivač, sa stotinama sićušnih zuba.',
    'skeleton.fact.utahraptor': 'Najveći raptor: kandža na nozi bila mu je duga kao lenjir.',
    'skeleton.fact.ceratosaurus':
      'Na nosu mu je kratak rog, a niz leđa mu je išao red malih koštanih pločica.',
    'skeleton.fact.megalosaurus':
      'Prvi dinosaurus koji je ikad dobio ime, pre skoro 200 godina, po komadu njegove vilice.',
    'skeleton.fact.corythosaurus':
      'Kresta mu ima oblik okruglog šlema, šuplja iznutra za glasno dozivanje.',
    'skeleton.fact.lambeosaurus':
      'Kresta mu liči na sekirču: jedan deo gleda napred, a drugi nazad.',
    'skeleton.fact.chasmosaurus':
      'Okovratnik mu je ogroman, ali ima dva velika otvora, pa je bio lak.',
    'skeleton.fact.psittacosaurus':
      'Imao je kljun kao papagaj, a gutao je kamenčiće da melje hranu u stomaku.',
    'skeleton.fact.hypsilophodon':
      'Mali brzi trkač sa krutim repom koji mu je pomagao da naglo skreće.',
    'skeleton.fact.yutyrannus':
      'Veliki rođak T-reksa koji je bio pokriven dugim pahuljastim perjem.',
    'skeleton.fact.suchomimus':
      'U čeljustima je imao oko stotinu povijenih zuba za hvatanje ribe, a na palcu veliku kandžu.',
    'skeleton.fact.ouranosaurus':
      'Visoki nastavci na leđima držali su grbu ili jedro, možda zalihu hrane za sušu.',
    'skeleton.fact.sauropelta': 'Dugi šiljci štitili su mu vrat i ramena, kao ogrlica od trnja.',
    'skeleton.fact.euoplocephalus': 'Čak su i kapci imali male koštane štitove!',
    'skeleton.fact.brachiosaurus':
      'Prednje noge su mu duže od zadnjih, pa mu se leđa spuštaju kao kod žirafe.',
    'skeleton.fact.apatosaurus':
      'Pršljenovi vrata su mu široki i teški, a vrat mu je bio veoma snažan.',
    'skeleton.fact.camarasaurus':
      'Lobanja mu je kratka i četvrtasta, sa velikim otvorima za nos i zubima kao kašičice.',
    'skeleton.fact.saltasaurus':
      'Dugovrat sa oklopom: u koži je imao hiljade malih koštanih kvržica.',
    'skeleton.fact.coelophysis':
      'Kosti su mu šuplje kao kod ptice; stotine njegovih kostura pronađeno je na jednom mestu.',
    'skeleton.fact.herrerasaurus':
      'Jedan od prvih dinosaurusa: njegov kostur je stariji od skoro svih ostalih.',
    'skeleton.fact.eoraptor': 'Rani mali dinosaurus sa dve vrste zuba: za meso i za biljke.',
    'skeleton.fact.dakotaraptor':
      'Kvržice na kostima ruku pokazuju gde su rasla velika pera krila.',
    'skeleton.fact.albertosaurus': 'Lakši od T-reksa i sa dužim nogama, pa je mogao brže da trči.',
    'skeleton.fact.daspletosaurus':
      'Na licu je imao hrapave kvrge, a u čeljustima mnogo velikih zuba: bliski rođak T-reksa.',
    'skeleton.fact.tarbosaurus': 'T-reks Azije: ruke su mu bile najsitnije u celoj porodici.',
    'skeleton.fact.majungasaurus':
      'Na temenu ima jednu malu kvrgu kao rog, a lobanja mu je kratka i debela.',
    'skeleton.fact.concavenator':
      'Dve visoke kosti na leđima, odmah ispred kukova, pravile su čudnu malu grbu.',
    'skeleton.fact.shunosaurus': 'Dugovrat sa malim koštanim buzdovanom na kraju repa.',
    'skeleton.fact.mamenchisaurus':
      'Vrat mu je bio dug kao pola celog tela: jedan od najdužih vratova ikada.',
    'skeleton.fact.centrosaurus':
      'Jedan veliki rog na nosu i dve kuke savijene napred sa vrha okovratnika.',
    'skeleton.fact.pentaceratops':
      'Okovratnik mu je toliko dug da mu je lobanja jedna od najdužih kod kopnenih životinja.',
    'skeleton.fact.einiosaurus': 'Rog na nosu mu se savija dole i napred, kao otvarač za flaše.',
    'skeleton.fact.minmi':
      'Mali oklopni dinosaurus iz Australije sa koštanim pločicama čak i na stomaku.',
    'skeleton.fact.gastonia': 'Šiljci mu štrče iz bokova sve do repa, kao kod kaktusa koji hoda.',
    'skeleton.fact.tenontosaurus': 'Njegov veoma dug rep držale su krutim koštane šipke duž kičme.',
    'skeleton.fact.muttaburrasaurus':
      'Na njušci je imao veliku šuplju kvrgu, možda za glasno trubljenje.',
    'skeleton.fact.pteranodon':
      'Uopšte nije imao zube, a sa glave mu je nazad štrčala duga koštana kresta.',
    'skeleton.fact.tapejara': 'Kresta mu je bila viša od glave, kao veliko jedro na nosu.',
    'skeleton.fact.dsungaripterus':
      'Čeljusti su mu na vrhu povijene nagore kao pinceta, za vađenje školjki sa stena.',
    'skeleton.fact.tupandactylus':
      'Kresta mu je bila ogromno tanko jedro od kože na koštanom štapiću.',
    'skeleton.fact.nyctosaurus': 'Kresta mu liči na ogroman jelenji rog i duža je od celog tela.',
    'skeleton.fact.anhanguera':
      'Okrugle kreste na vrhovima čeljusti pomagale su mu da seče vodu dok lovi ribu.',
    'skeleton.fact.elasmosaurus':
      'Vrat mu ima oko 70 pršljenova: više nego vrat bilo koje druge životinje.',
    'skeleton.fact.liopleurodon':
      'Kratak vrat i ogromna glava sa dugim jakim čeljustima: lovac mora.',
    'skeleton.fact.tylosaurus': 'Njuška mu se završava tvrdim koštanim vrhom, dobrim za udaranje.',
    'skeleton.fact.kronosaurus':
      'Lobanja mu je bila duga otprilike koliko je visok odrastao čovek, a zubi kao banane.',
    'skeleton.fact.dakosaurus':
      'Morski krokodil sa perajima i repnim perajem i velikim zubima kao T-reks.',
    'skeleton.fact.sarcosuchus':
      'Bio je dug kao autobus, a njuška mu se završava velikom okruglom kvrgom.',
    'skeleton.fact.simosuchus':
      'Mali krokodil sa kratkim prćastim nosem i zubima kao listići za biljke.',
    'skeleton.fact.didelphodon':
      'Mala životinja sa veoma jakim ugrizom, mogla je da krcka puževe kućice.',
    'skeleton.fact.castorocauda': 'Krznena životinja koja pliva, sa pljosnatim repom kao dabar.',
    'skeleton.fact.protostega':
      'Oklop mu nije bio pun: između rebara su bili veliki otvori, da bi lakše plivao.',
    'skeleton.fact.metoposaurus':
      'Oči su mu daleko napred na pljosnatoj glavi, širokoj kao automobilska guma.',
    'skeleton.fact.palaeosaniwa': 'Džinovski gušter, rođak današnjih varana, sa dugim jakim repom.',
    'find.fossil.ammonite.story':
      'Amonit je živeo u moru u uvijenoj ljušturi, kao puž sa pipcima. Dok je rastao, gradio je nove sobice u ljušturi i živeo u poslednjoj. Neki amoniti bili su veliki kao točak automobila!',
    'find.fossil.fern.story':
      'Paprati su rasle svuda mnogo pre nego što su se pojavili cvetovi, a mnogi biljojedi voleli su da ih žvaću. List je pao u meko blato, blato se pretvorilo u kamen, a list je u njemu ostavio svoj crtež.',
    'find.fossil.footprint.story':
      'Dinosaurus je prošao po mokrom pesku kraj jezera. Pesak se osušio, novi slojevi su ga prekrili, a otisak je ostao milionima godina. Po otisku naučnici znaju koliko je brzo išao njegov vlasnik.',
    'find.fossil.egg.story':
      'Iz ovog jajeta niko se nije izlegao: pretvorilo se u kamen. Neka jaja dinosaurusa su okrugla kao lopte, druga duguljasta kao vekne hleba. U nekim kamenim jajima naučnici su našli čak i sićušne kosti mladunaca.',
    'find.fossil.tooth.story':
      'Veliki šiljat zub sa sitnim zupcima na ivici, kao nož za hleb. Mesojedi su gubili zube celog života, a na mestu svakog uvek je izrastao novi. Zato se njihovi zubi tako često nalaze.',
    'find.fossil.shell.story':
      'Morska školjka visoko na suvom? Da: davno je ovu dolinu prekrivalo toplo plitko more. More je otišlo, a njegove školjke su ostale u kamenu.',
    'find.fossil.coprolite.story':
      'Da, ovo je kamena kaka! Zove se koprolit. Vrlo je korisna: u njoj naučnici nalaze komadiće kostiju i biljaka i saznaju šta je dinosaurus jeo za večeru. I ne brini, odavno više ne miriše.',
    'find.fossil.feather.story':
      'Pero utisnuto u kamen. Mnogi mali dinosaurusi imali su perje, a ptice su potomci dinosaurusa. Znači, vrabac na krovu je vrlo mali rođak T-reksa!',
    'find.fossil.fish.story':
      'Cela riba u kamenu, sa svakim perajem i svakom tankom koščicom. Spustila se na mirno dno jezera, a fini mulj ju je prekrio tako nežno da se ništa nije polomilo.',
    'find.fossil.dragonfly.story':
      'Mnogo pre dinosaurusa živeli su vilini konjici sa krilima širim od galebovih. Ovaj je manji, ali se na krilima još vidi tanka mreža žilica.',
    'find.fossil.seaUrchin.story':
      'Morski jež je izgubio bodlje, ali je ostao njegov okrugli oklop sa pet redova tačkica. Ljudi su nekada nalazili takvo kamenje i zvali ga „hlepčići vila“.',
    'find.fossil.pinecone.story':
      'Šišarka sa drveta koje je raslo kada su ovuda hodali dinosaurusi. Visoka drveća sa šišarkama bila su hrana dugovratih divova, koji su dosezali do samih vrhova.',
    'find.amber.mosquito.story':
      'Ćilibar je stara smola drveća koja je postala tvrda i providna kao staklo boje meda. Komarac je seo na lepljivu kap i ostao u njoj milionima godina.',
    'find.amber.feather.story':
      'Sićušno pero u ćilibaru, još kao da je meko i sa svojom bojom. Naučnici su jednom u ovakvom komadu ćilibara našli ceo pernati rep malog dinosaurusa.',
    'find.amber.ant.story':
      'Mrav koji je trčao uz stablo drveta pre sto miliona godina. Mravi su već tada bili vredni kao danas i izgledaju skoro isto.',
    'find.amber.spider.story':
      'Mali pauk uhvaćen u smolu, sa svih osam nogu. Pauci su pleli mreže među papratima dok su ispod hodali dinosaurusi.',
    'find.amber.flower.story':
      'Jedan od prvih cvetova na Zemlji! Cveće se pojavilo u vreme dinosaurusa, i polako je zeleni svet postao šaren.',
    'find.amber.beetle.story':
      'Buba sa sjajnim leđima. Buba na Zemlji ima više nego skoro bilo kojih drugih životinja, a gmižu ovuda još od vremena pre dinosaurusa.',
    'find.item.compass.story':
      'Mesingani kompas profesorke Line Vejl, sa slovima L. V. na poklopcu. Sem je zapisao u dnevniku da ga je Lina izgubila već prvog dana, trčeći za malim raptorom da vidi gde mu je gnezdo.',
    'find.item.spectacles.story':
      'Okrugle naočare sa jednim napuklim staklom. Mirine su: sagnula se da pogleda čudan cvet, a radoznali dugovrat joj je pomirisao šešir. Mira je poskočila, a naočare su odletele u travu.',
    'find.item.watch.story':
      'Džepni sat Boa. Bo je uvek govorio: „Večera je u sedam, bilo dinosaurusa ili ne!“ Sat je stao u sedam i pet. Da li je tog dana bilo večere? Dnevnik o tome ćuti.',
    'find.item.notebook.story':
      'Mala beležnica puna brojeva: koliko je visok svaki dinosaurus, koliko daleko hoda, koliko jaja ima u gnezdu. Na poslednjoj strani Lina je napisala: „Moramo sve da izbrojimo, inače nam niko neće verovati.“',
    'find.item.lantern.story':
      'Logorska lampa koja je svake noći visila kraj šatora. Sem je pisao da je samo njeno svetlo čuvalo Boove palačinke od radoznalih malih dinosaurusa.',
    'find.item.mapTube.story':
      'Kožna tuba za Tomove mape. Unutra je smotana skica: dolina sa velikim upitnikom daleko na severu i reči „Ovde živi nešto veliko. Vratiti se sa više strelica.“',
    'find.item.whistle.story':
      'Mesingana pištaljka na kanapu. Njom su se članovi ekspedicije dozivali u visokim papratima: jedan zvižduk — „dođi ovamo“, dva — „gle, novi dinosaurus!“, tri — „bežimo!“.',
    'find.item.photo.story':
      'Stara fotografija petoro nasmejanih ljudi kraj prašnjavog kamiona: Lina, Tom, Mira, Bo i Sem, na dan dolaska. Iza njih, sasvim mala, iz drveća viri dugačak vrat.',
    'find.item.key.story':
      'Težak stari ključ sa glavom dinosaurusa na dršci. Lina ga je napravila za veliki ormar u laboratoriji, gde su se čuvale najdragocenije bočice. Brava nikad nije pronađena.',
    'find.item.letter.story':
      'Zapečaćeno pismo koje Sem nikad nije poslao kući: „Draga mama, dobro sam. Mnogo jedem. Danas mi je dinosaurus pojeo šešir. Molim te, ne govori baki, brinuće. Voli te Sem.“',
    'prompt.museum.stand': '{@E} — slagati ovaj kostur 🦴',
    'museum.board.title': '🦴 Kostur: {name}',
    'museum.board.unknown': 'nepoznata životinja',
    'museum.board.count': 'Kostiju na mestu: {n} od 5',
    'museum.board.howto':
      'Prevuci kost iz torbe na njeno mesto u obrisu od krede. Ili klikni na kost, pa na njeno mesto.',
    'museum.board.keys': '← → izaberi kost · ↑ ↓ izaberi mesto · E stavi · Esc odlazi',
    'museum.board.bag': 'Kosti ove sale u tvojoj torbi',
    'museum.board.empty': 'U torbi još nema kostiju ove sale. Iskopaj ih na mestima iskopavanja ⛏️',
    'museum.board.places': 'Mesta na kosturu',
    'museum.board.right': '✨ Kost je na svom mestu!',
    'museum.board.whole': '🎉 Kostur je ceo! Obrisa od krede više nema: sada je to pravi kostur.',
    'museum.board.otherKind':
      'Hmm, ova kost je od druge životinje: {name}. Njen kostur stoji na drugom postolju.',
    'museum.board.otherPlace': 'Ne ovde: ovo je {part}. Potraži mesto za ovu kost u obrisu.',
    'museum.board.pick': 'Prvo izaberi kost iz torbe.',
    'museum.board.close': '🚶 Odlazi',
    'prompt.museum.exit': '{@E} — izađi u dolinu',
    'prompt.museum.tools': '{@E} — uzmi staru lopatu i četkicu 🪏🖌️',
    'prompt.museum.repair':
      '🧱 {hall} je zatvorena odronom. {@E} — raščisti kamenje: 🪙 {coins}, 🪵 {planks}, 🔩 {metal}',
    'museum.keys':
      'WASD — hodaj · Shift — trči · E — radnja · V — kamera · točkić — bliže ili dalje · 🖱️ povuci mišem — pogledaj okolo i gore u tavanicu',
    'museum.gallery': 'Velika galerija',
    'jungle.walk': '🚶 Peške',
    'jungle.fly': '🦅 U letu',
    'jungle.time.day': '☀️ Dan',
    'jungle.time.sunset': '🌅 Zalazak',
    'jungle.time.night': '🌙 Noć',
    'jungle.counter': '📊 Brojač',
    'jungle.height': 'Visina: {n} m',
    'jungle.loading': '🌿 Džungla raste…',
    'biome.name.forest': '🌳 Šuma',
    'biome.name.taiga': '🌲 Četinarska šuma',
    'biome.name.meadow': '🌼 Livada',
    'biome.name.swamp': '🐸 Močvara',
    'biome.name.lake': '🦆 Jezero',
    'biome.name.desert': '🌵 Pustinja',
    'biome.name.snow': '❄️ Sneg',
    'biome.name.rocks': '🪨 Stene',
    'biome.name.volcano': '🌋 Vulkan',
    'biome.name.jungle': '🌴 Džungla',
    'biome.loading.forest': '🌳 Šuma raste…',
    'biome.loading.taiga': '🌲 Jele rastu…',
    'biome.loading.meadow': '🌼 Livada cveta…',
    'biome.loading.swamp': '🐸 Močvara se budi…',
    'biome.loading.lake': '🦆 Jezero se puni…',
    'biome.loading.desert': '🌵 Pesak se slaže…',
    'biome.loading.snow': '❄️ Sneg pada…',
    'biome.loading.rocks': '🪨 Stene se dižu…',
    'biome.loading.volcano': '🌋 Vulkan se budi…',
    'look.loading': '🪵 Spremamo izlog…',
    'look.choose': 'Šta da pokažemo',
    'look.thing.chop': '🪓 Sečemo drvo',
    'look.chop.go': '🪓 Seci',
    'look.thing.mine': '⛏️ Rudnik',
    'look.mine.go': '⛏️ Kopaj',
    'look.mine.day': '⛏️ Prolazi dan: žila rude ponovo raste',
    'look.thing.camp': '🏕️ Logor',
    'look.camp.go': '🔥 Upali svetla',
    'look.camp.day': '🌙 Veče u logoru',
    'look.thing.dark': '🏰 Mračni grad',
    'look.dark.go': '🐾 Oslobodi malog',
    'look.dark.day': '✨ Kristal je pobeleo: mali je slobodan!',
    'look.thing.farm': '🏡 Farma',
    'look.farm.go': '🥚 Nahrani i izlegni',
    'look.farm.day': '🐣 Mali se izlegao!',
    'look.thing.places': '🗺️ Mesta sveta',
    'look.places.go': '🔍 Istraži',
    'look.places.day': '✨ Znaci na kamenju svetle!',
    'look.thing.hero': '🧒 Istraživač i prijatelji',
    'look.hero.go': '🎒 Krećemo!',
    'look.hero.day': '🦖 Svi su spremni za put!',
    'look.thing.zoo': '🦖 Park dinosaurusa',
    'look.thing.portals': '🌀 Portali',
    'look.zoo.go': '🍖 Nahrani ih',
    'look.portals.go': '🌀 Kroz portal!',
    'look.zoo.day': '🦖 U parku je {n} dinosaurusa',
    'look.portals.day': '🌀 Kroz portal {n}',
    'look.toStage': '📷 Nazad na izlog',
    'look.chop.day': '🌱 Dan {n}: na mestu panja raste novo drvo',
    'scene.choose': 'Scena',
    'scene.group.places': '🌍 Mesta',
    'scene.group.looks': '🎬 Izlozi',
    'scene.group.dinos': '🦖 Dinosaurusi',
    'scene.dino.one': '🔍 Jedna vrsta izbliza',
    'biome.choose': 'Mesto',
    'biome.sound.on': '🔊 Zvuk',
    'biome.sound.off': '🔇 Zvuk',
    'jungle.creature.choose': 'Vrsta',
    'jungle.creature.trex': '🦖 Tiranosaurus',
    'jungle.creature.diplodocus': '🦕 Diplodokus',
    'jungle.creature.ptero': '🦅 Pterodaktil',
    'jungle.move.stand': '🧍 Stoji',
    'jungle.move.walk': '🐾 Hodaj',
    'jungle.move.eat': '🌿 Jedi lišće',
    'jungle.move.swim': '🌊 Plivaj',
    'jungle.move.fly': '🦅 Leti',
    'jungle.move.preen': '✨ Čisti krila',
    'jungle.move.roar': '📣 Riči',
    'jungle.move.look': '👀 Gledaj me',
    'jungle.coloring': '🎨 Boje {n}',
    'jungle.hatching': '🥚 Dinosaurus se izleže…',
    'jungle.creature.hint': '🖱️ Prevuci mišem da obiđeš dinosaurusa · točkić — bliže ili dalje',
    'jungle.keys':
      'WASD — hodaj · Shift — brže · F — poleti ili sleti · točkić — visina leta · T — doba dana · 🖱️ vuci mišem — razgledaj',
    'museum.plaque.unknown': '❓ Životinja koju još nisi sreo',
    'museum.plaque.bones': '🦴 Kostiju na skeletu: {n} od 5',
    'prompt.museum': '{@E} — uđi u stari muzej 🏛️',
    'museum.hall.entrance': 'Ulazna dvorana',
    'museum.hall.predators': 'Dvorana grabljivaca',
    'museum.hall.longnecks': 'Dvorana dugovratih',
    'museum.hall.horned': 'Dvorana rogova i oklopa',
    'museum.hall.duckbills': 'Dvorana pačjih kljunova i biljojeda',
    'museum.hall.small': 'Dvorana malih i pernatih',
    'museum.hall.sky': 'Dvorana neba',
    'museum.hall.sea': 'Dvorana mora',
    'museum.hall.neighbours': 'Dvorana suseda dinosaurusa',
    'museum.hall.fossils': 'Dvorana fosila i ćilibara',
    'museum.hall.expedition': 'Dvorana stare ekspedicije',
    'museum.reward.hat': 'šlem arheologa',
    'museum.reward.goldBrush': 'zlatna četkica (više snage u svakom iskopavanju)',
    'museum.reward.rareEgg': 'retko jaje (već je u gnezdu)',
    'museum.reward.bag': 'torba za nalaze (još jedno mesto iskopavanja na mapi)',
    'museum.reward.lantern': 'fenjer (noću je na iskopavanju svetlo)',
    'museum.reward.medal': 'medalja dvorane (u trofejima)',
    'msg.museum.noPay': '🧱 Da se raščisti kamenje treba 🪙 {coins}, 🪵 {planks} i 🔩 {metal}.',
    'msg.museum.repaired': '🏛️ Kamenje je raščišćeno: {hall} je otvorena!',
    'msg.museum.tools':
      '🖌️🪏 Uzeo si staru četkicu i lopatu! Sada možeš da kopaš na ⛏️ mestima iskopavanja.',
    'msg.museum.lens':
      '🔍 Tri cela skeleta! Muzej ti poklanja lupu: jednom po iskopavanju pokazuje šta leži ispod polja.',
    'msg.museum.reward': '🏆 {hall} je kompletna! Tvoja nagrada: {what}.',
    'msg.shop.wideBrush': '🖌️ Široka četka! Sada svako iskopavanje ima više snage.',
    'msg.shop.strongShovel': '🪏 Jaka lopata! Pomera kamen jednim udarcem.',
    'msg.shop.toolHave': 'Ovo već imaš.',
    'msg.shop.toolLocked': 'Prvo pronađi stari alat u muzeju kod farme.',
    'ui.shop.toolHave': 'već imaš',
    'ui.shop.toolLocked': 'prvo pronađi stari alat u muzeju',
    'ui.outfit.hat.digger': 'Šlem arheologa',
    'ui.field.dig': '⛏️ Iskopavanje',
    'ui.bigMap.mine': 'Rudnik (metal)',
    'ui.bigMap.dig': 'Mesto iskopavanja: pod zemljom leži nešto drevno',
    'ui.dig.brush': 'Četkica',
    'ui.dig.shovel': 'Lopata',
    'ui.dig.lens': 'Lupa',
    'ui.dig.strength': '💪 Snaga: {n} od {max}',
    'ui.dig.info': 'Kako se kopa',
    'ui.dig.tip':
      'Četkica (1) skida jedan sloj i ništa ne lomi. Lopata (2) skida dva sloja odjednom i pomera kamenje, ali lomi nalaz ako do njega stigne! Otvoreno polje pokazuje koliko polja sa nalazima ima pored njega.',
    'ui.dig.rockCell': 'Kamen (pomera ga samo lopata)',
    'ui.dig.earthCell': 'Zemlja: slojeva {n}',
    'ui.dig.brokenCell': 'Slomljen nalaz',
    'ui.dig.openCell': 'Otvorena zemlja; nalaza pored: {n}',
    'ui.dig.hard': '🪨 Kamen! Četkica ga ne može pomeriti, samo lopata.',
    'ui.dig.broke': '💥 Joj! Lopata je udarila nalaz i slomila ga.',
    'ui.dig.out': '✨ Iskopano celo: {name}! Već je u zbirci.',
    'ui.dig.hidden': '🔎 U zemlji je skriveno nalaza: {n}',
    'ui.dig.hiddenMore': '🔎 U zemlji je skriveno još: {n}. Kopaj dalje!',
    'ui.dig.allOut': '✨ Sve je pronađeno!',
    'ui.dig.dugOut': '✨ Iskopano:',
    'find.ofSpecies': '{species}: {what}',
    'msg.dig.out':
      '✨ Iskopano celo: {what}! Već je u zbirci: dnevnik 📔, kartica „Nalazi”. U zemlji je skriveno još: {left}. Kopaj dalje!',
    'msg.dig.outBone':
      '✨ Iskopano celo: {what}! Već je u zbirci: dnevnik 📔, kartica „Nalazi”, a kosti stavi na postolja u muzeju. U zemlji je skriveno još: {left}. Kopaj dalje!',
    'ui.dig.found': '✨ Pronađeno i odneto u zbirku:',
    'ui.dig.brokenList': '💥 Slomljeno lopatom (izgubljeno):',
    'ui.dig.leftList': '⛰️ Ostalo u zemlji (nestalo snage):',
    'msg.dig.noTools':
      '⛏️ Za kopanje trebaju lopata i četkica. Nalaze se u starom muzeju kod farme!',
    'msg.dig.again': '⛏️ Iskopavanje je kao što si ga ostavio. Nastavi!',
    'msg.dig.open1': '⛏️ Malo iskopavanje: ovde leži jedan nalaz. Pažljivo četkicom!',
    'msg.dig.open2': '⛏️ Veće iskopavanje sa kamenjem: ovde leže dva nalaza.',
    'msg.dig.open3':
      '⛏️ Veliko iskopavanje daleko od kuće: ovde leže tri nalaza, možda čak i ćilibar!',
    'msg.dig.found':
      '✨ Iskopavanje je gotovo! U zbirku: {finds:list}. Pogledaj ih u dnevniku 📔, na kartici „Nalazi”. Na mapi je novo mesto iskopavanja.',
    'msg.dig.foundBroke':
      '✨ Iskopavanje je gotovo! U zbirku: {finds:list}; slomljeno: {broken}. Pogledaj ih u dnevniku 📔, na kartici „Nalazi”. Na mapi je novo mesto iskopavanja.',
    'msg.dig.broke':
      '💥 Iskopavanje je gotovo, ali je lopata slomila ono što je ovde ležalo (slomljeno: {broken}). Sledeći put četkicom kod brojeva! Na mapi je novo mesto iskopavanja.',
    'msg.dig.empty':
      '⛰️ Nestalo je snage, nalazi ostaju u zemlji. Na mapi je novo mesto iskopavanja.',
    'find.bone.skull': 'lobanja',
    'find.bone.spine': 'vrat i kičma',
    'find.bone.ribs': 'rebra',
    'find.bone.legs': 'kosti nogu',
    'find.bone.wings': 'kosti krila',
    'find.bone.flippers': 'kosti peraja',
    'find.bone.tail': 'rep',
    'find.fossil.ammonite.name': 'Amonit',
    'find.fossil.fern.name': 'List paprati u kamenu',
    'find.fossil.footprint.name': 'Otisak stopala dinosaurusa',
    'find.fossil.egg.name': 'Okamenjeno jaje',
    'find.fossil.tooth.name': 'Veliki zub',
    'find.fossil.shell.name': 'Drevna školjka',
    'find.fossil.coprolite.name': 'Koprolit (okamenjena kaka!)',
    'find.fossil.feather.name': 'Pero u kamenu',
    'find.fossil.fish.name': 'Okamenjena riba',
    'find.fossil.dragonfly.name': 'Ogroman vilin konjic u kamenu',
    'find.fossil.seaUrchin.name': 'Morski jež',
    'find.fossil.pinecone.name': 'Okamenjena šišarka',
    'find.amber.mosquito.name': 'Ćilibar sa komarcem',
    'find.amber.feather.name': 'Ćilibar sa percetom',
    'find.amber.ant.name': 'Ćilibar sa mravom',
    'find.amber.spider.name': 'Ćilibar sa paukom',
    'find.amber.flower.name': 'Ćilibar sa cvetom',
    'find.amber.beetle.name': 'Ćilibar sa bubom',
    'find.item.compass.name': 'Stari mesingani kompas',
    'find.item.spectacles.name': 'Okrugle naočare',
    'find.item.watch.name': 'Džepni sat',
    'find.item.notebook.name': 'Terenska beležnica',
    'find.item.lantern.name': 'Logorska lampa',
    'find.item.mapTube.name': 'Tuba za mape',
    'find.item.whistle.name': 'Mesingana zviždaljka',
    'find.item.photo.name': 'Stara fotografija',
    'find.item.key.name': 'Stari ključ',
    'find.item.letter.name': 'Zapečaćeno pismo',
    'ui.field.place.nest': '🪺 Stara gnezda',
    'ui.oddEgg.round': 'Runda {n} od {all}',
    'ui.oddEgg.egg': 'jaje {n}',
    'ui.stars.guess': 'Ko se krije u zvezdama? Nacrtaj i videćeš!',
    'ui.stars.who': 'U zvezdama je {species:emoji} {species}!',
    'ui.stars.star': 'zvezda {n}',
    'ui.pedia.skeleton': '🦴 Njegov ceo kostur stoji u muzeju: sam si ga sastavio.',
    'ui.pedia.seen': '📷 Viđen i fotografisan, ali još nije uhvaćen.',
    'ui.photo.hint': '📷 P — snimi · Esc — skloni foto-aparat. Stavi dinosaurusa u sredinu!',
    'ui.photo.hintPad': '📷 LB — snimi · B — skloni foto-aparat. Stavi dinosaurusa u sredinu!',
    'ui.album': '📷 Foto-album',
    'ui.album.none':
      'Još nema fotografija. Pritisni P u šumi da pogledaš kroz foto-aparat, i opet P da snimiš.',
    'ui.album.count': 'Fotografije: {n} od {total}',
    'ui.album.view': '🏞️ Lep pogled',
    'ui.album.sleep': '💤 spava',
    'ui.album.night': '🌙 noću',
    'ui.album.back': '← Sve fotografije',
    'ui.album.delete': '🗑️ Obriši fotografiju',
    'ui.album.deleteAsk': 'Da obrišem ovu fotografiju zauvek?',
    'ui.bigMap': '🗺️ Velika mapa',
    'ui.bigMap.explored': 'Istraženo: {n}% zemlje oko kuće. Idi dalje, i magla će se razići!',
    'ui.bigMap.toHero': '🔺 Do mene',
    'ui.bigMap.marks': 'Tvoje oznake: {n} od {max}',
    'ui.bigMap.markHint':
      'Izaberi oznaku i klikni na mapu da je postaviš. Vidi se i na kompasu. Klikni na svoju oznaku na mapi da je skloniš. Vuci mapu da razgledaš.',
    'ui.bigMap.legend': 'Šta znače znakovi',
    'ui.bigMap.filterHint': 'Klikni na znak da ga sakriješ na mapi ili ponovo pokažeš.',
    'ui.bigMap.you': 'Ti',
    'ui.bigMap.home': 'Istraživački kamp',
    'ui.bigMap.farm': 'Tvoja farma',
    'ui.bigMap.museum': 'Stari muzej',
    'ui.bigMap.dark': 'Mračni grad krivolovaca',
    'ui.bigMap.camp': 'Logor krivolovaca',
    'ui.bigMap.ruin': 'Stare ruševine',
    'ui.bigMap.lab': 'Nestala laboratorija',
    'ui.bigMap.mystery': 'Tajanstvena mesta: kamenje, kosti, gnezda, logor ekspedicije',
    'ui.bigMap.portal': 'Lukovi-portali drevnog naroda (✓ probuđen)',
    'ui.bigMap.page': 'Ovde leži stranica dnevnika',
    'ui.bigMap.goal': 'Kuda ići: koga naći',
    'ui.bigMap.mark': 'Tvoje oznake',
    'ui.bigMap.done': 'Već urađeno',
    'ui.bigMap.close': 'Zatvori mapu (M)',
    'msg.weather.rainbow': '🌈 Duga! Kiša je prestala, i nad zemljom je izašla duga.',
    'msg.volcano.awake':
      '🌋 Vulkan se probudio! Iz kratera leti lava i teče niz padine. Odavde je bezbedno gledati. Mira je o tome pisala u svojim beleškama u rancu.',
    'msg.noDarts':
      'Nema više strelica! Kupi ih u šatoru-prodavnici u kampu ili ih zaradi zadacima.',
    'msg.dartHit':
      '🎯 Pogodak! {species:emoji} {species}: još {left} {left#strelica|strelice|strelica} — i zaspaće.',
    'msg.asleep': '😴 {species:emoji} {species} je zaspao! Priđi i pritisni {@E} dok spava.',
    'msg.scared':
      '😱 {species:emoji} {species} te je uplašio! Hrabrost {hearts}. Beži ({@RUN}) ili ga uspavaj!',
    'msg.fainted': 'Mnogo si se uplašio i pobegao kući. Odmori se — hrabrost je opet puna ❤️',
    'msg.trapSprung': '🪤 U mrežu se uhvatio {species:emoji} {species}! Spava — povedi ga ({@E}).',
    'msg.needCloud': '🌫️ Oblak sna je u zlatnom sanduku u napuštenom centru.',
    'msg.needNet': '🪤 Mreže-zamke su u zlatnom sanduku u napuštenom centru.',
    'msg.noNets': '🪤 Nema više mreža.',

    'prompt.box': '{@E} — otvori kutiju 📦',
    'prompt.box.gold': '{@E} — otvori zlatni sanduk ✨',
    'prompt.debris': '{@E} — rastavi olupinu 🪵',
    'prompt.home': '{@E} — uđi u istraživački kamp 🏕️ (unutra je tabla sa zadacima)',
    'prompt.tent.quests': '{@E} — 📋 šator sa zadacima: ovde traže pomoć',
    'prompt.tent.shop': '{@E} — 🏪 šator-prodavnica',
    'prompt.tent.nest': '{@E} — 🪺 šator-gnezdo: jaja i bebe',
    'prompt.tent.work': '{@E} — 🧩 šator zagonetki: reši ih za novčiće',
    'prompt.tent.pedia': '{@E} — 📖 šator Dinopedije',
    'prompt.lab': '{@E} — uđi u laboratoriju 🧪',
    'msg.lab.enter': '🧪 U laboratoriji si: proučavaj DNK dinosaurusa i ukrsti dve vrste!',
    'ui.camp.close': '✕ Izađi napolje',
    'prompt.dark': '{@E} — priđi Mračnom gradu 🏯',
    'prompt.camp': '{@E} — otvori kavez ⛺',
    'prompt.dino': '{@E} — {species:emoji} {species}: kartica, preseli u drugi tor',
    'prompt.feeder': '{@E} — stavi {food} u hranilicu (u hranilici {stock}, kod tebe {have})',
    'prompt.feeder.full': 'Hranilica je puna {food}',
    'prompt.garden': '{@E} — uberi šargarepu 🥕 ×{n}',
    'prompt.garden.growing': '🥕 Šargarepa raste…',
    'prompt.pond': '{@E} — upecaj ribu 🐟 ×{n}',
    'prompt.pond.growing': '🐟 Ribice rastu…',
    'prompt.incubator': '{@E} — pogledaj u inkubator 🥚',
    'prompt.board': '{@E} — pročitaj tablu farme 📋: ko gde živi i kome treba pomoć',
    'prompt.kassa': '{@E} — uzmi zaradu 🪙{coins}',
    'prompt.kassa.waiting': '🎟️ Blagajna čeka posetioce',

    'build.removeWhat': 'Priđi građevini koju želiš da ukloniš',
    'build.moveWhat': 'Priđi građevini koju želiš da pomeriš',
    'build.pick': '{@E} — podigni {item:emoji} {item}',
    'build.put': '{@E} — postavi {item:emoji} {item} ovde ({@Q} — okreni)',
    'build.remove': '{@E} — ukloni {item:emoji} {item} (vraća se {cost})',
    'build.locked': 'Otvara se kad farma ima {stars} ⭐',
    'build.noMoney': 'Nije dovoljno: treba {cost}',
    'build.build': '{@E} — napravi {item:emoji} {item} ({cost})',
    'ui.habitat': 'živi {biomes:list}, od {dist} m od kuće',
    'ui.habitat.near': 'živi {biomes:list}, odmah kod kuće',
    'ui.farm.missing': 'Još nema na farmi:',
    'goal.next': '🎯 {goal}',
    'guide.pen': 'Napravi tor na farmi 🏡 — pritisni tamo {@B}',
    'guide.catch': 'Uhvati dinosaurusa 🦕: strelice {@FIRE}, pa {@E}',
    'guide.dinos': 'Uhvati za farmu još {n} {n#dinosaurusa|dinosaurusa|dinosaurusa}',
    'guide.species': 'Nađi novu vrstu: {species:emoji} {species} — {where}',
    'guide.buildings': 'Napravi na farmi još {n} {n#građevinu|građevine|građevina}',
    'guide.happy': 'Usreći dinosauruse: hrana, voda, igračke i prijatelji',
    'guide.homeless':
      'Dinosaurusa bez doma: {n}. Napravi za njih {item:emoji} {item:lc} ({@B}) — zvezde broje samo one koji žive u toru',
    'guide.land':
      '{item:emoji} Na farmi nema mesta za „{item:lc}“. Kupi zemlju u prodavnici 🗺️ — farma raste za red polja sa svih strana',
    'guide.noRoomFull':
      '{item:emoji} Za „{item:lc}“ nema mesta, a farma je već najveća. Pomeri (M) ili ukloni (X) građevinu u režimu gradnje ({@B})',
    'guide.stolen':
      '🔓 Krivolovci su odveli tvog dinosaurusa: {species:lc}! Čeka u njihovom kavezu: {dir}, oko {dist} m od farme. Otvori bravu i vrati ga kući',
    'guide.metal':
      'Za „{item}” {item:emoji} nedostaje {n} 🔩 metala: iskopaj rudu u rudniku ⛏️ u stenama (pijuk se prodaje u šatoru-prodavnici) ili tamo kupi metal',
    'guide.rare':
      'Nađi još {n} {n#dinosaurusa|dinosaurusa|dinosaurusa} retke boje ✨ (uhvati ga u dolini, sačekaj mladunče srećnog para na farmi ili ga napravi u laboratoriji)',
    'guide.kassa': 'Napravi blagajnu 🎟️ — doći će posetioci',
    'guide.visitors': 'Čekaj posetioce 🎟️: još {n}',
    'guide.dark': 'Pet zvezdica! Idi do Mračnog grada 🏯 i otvori mu kapiju: popravi žice 🔌',
    'guide.done': 'Nađi sve dinosauruse i sve boje za Dinopediju 📖',
    'problem.outside': 'Graditi možeš samo na farmi 🏡',
    'problem.blocked': 'Ovde smeta druga građevina',
    'problem.gate': 'Ne zaklanjaj kapiju tora',
    'problem.hero': 'Odmakni se malo nazad',
    'problem.way': '🚧 Tako ćeš zatvoriti prolaz — ostavi stazu',
    'build.noRoomLand':
      '🗺️ Za ovo nigde na farmi nema mesta. Kupi zemlju u prodavnici — farma će porasti!',
    'build.noRoomFull':
      '🧹 Nigde nema mesta, a farma je već najveća. Prvo pomeri (M) ili ukloni (X) nešto.',

    'goal.dinos': 'Dinosaurusa u torovima: {have} od {need}',
    'goal.species': 'Različitih vrsta: {have} od {need}',
    'goal.buildings': 'Građevina na farmi: {have} od {need}',
    'goal.happy': 'Sreća dinosaurusa: {have} od {need}',
    'goal.rare': 'Retkih boja ✨: {have} od {need}',
    'goal.visitors': 'Posetilaca 🎟️: {have} od {need}',
    'home.waiting': 'čeka tor {item:emoji}',
    'home.pen': 'u toru {item:emoji}',

    'quest.catch': 'Uhvati {species:emoji} {species:acc}',
    'quest.catchMany': 'Uhvati {species:emoji} {species:acc} ×{n}',
    'quest.veg': 'Donesi 🥕 ×{n}',
    'quest.food': 'Donesi 🍖 ×{n}',
    'quest.grow': 'Odgajaj bebu do odraslog',
    'quest.growMany': 'Odgajaj bebu do odraslog ×{n}',
    'quest.hatch': 'Izlegni bebu iz jajeta 🥚',
    'quest.hatchMany': 'Izlegni bebu iz jajeta 🥚 ×{n}',
    'quest.build': 'Napravi na farmi: {item:emoji} {item:lc}',
    'quest.puzzle': 'Reši zagonetke u šatoru 🧩 ×{n}',
    'quest.visitors': 'Dočekaj posetioce na farmi 🎟️ ×{n}',
    'quest.happy': 'Usreći 😍 {n} {n#dinosaurusa|dinosaurusa|dinosaurusa} (sreća {score}+)',
    'msg.camp.empty': '⛺ Logor je prazan: krivolovci su pobegli. Dinosaurusi odavde su slobodni!',
    'msg.camp.guards':
      '🦖 Grabljivci-čuvari krivolovaca su budni ({n})! Prvo ih uspavaj strelicama.',
    'msg.camp.lock': '🔒 Na kavezu je brava sa šifrom. Pogodi šifru!',
    'msg.camp.freed':
      '🎉 Kavez je otvoren! {species:emoji} {n} {n#dinosaurus ide|dinosaurusa idu|dinosaurusa ide} na tvoju farmu. Krivolovci su pobegli! 🏃💨 +🪙{coins}',
    'msg.won':
      '🏆 Vođa krivolovaca se uplašio i pobegao iz kule! 🏃💨 Mračni grad je slobodan, a iz kule je izašao legendarni 🐲 Tiranotitan! {species:emoji} idu na tvoju farmu. +🪙{coins}',
    'msg.dark.free': '🏯 U Mračnom gradu je sada mirno: krivolovaca više nema. Bravo, čuvaru!',
    'msg.crate.locked': '🔌 Zlatni sanduk je u sefu, a sef nema struje. Popravi struju!',
    'msg.crate.powered': '💡 Struja je potekla! Sef je otvoren — uzmi zlatni sanduk ({@E}).',
    'msg.raid.coming':
      '🌙 Krivolovac sa {species:emoji} {species:ins} šunja se ka tvojoj farmi! Uspavaj grabljivca pre nego što stigne — gledaj 🦹 na kompasu.',
    'msg.raid.stopped':
      '😴 {species:emoji} krivolovca je zaspao, a krivolovac je pobegao! 🏃💨 Možeš da odvedeš {species:acc} na farmu ({@E}).',
    'msg.raid.tower': '🗼 Čuvar na kuli je zazvonio zvonom — krivolovac je pobegao!',
    'msg.raid.guard': '🛡️ Čuvar {species:emoji} {species} je oterao krivolovca!',
    'msg.raid.star': '{species:emoji} Zvezda farme je zarikala — krivolovac je u strahu pobegao!',
    'msg.raid.happy':
      '🦹 Krivolovac je došao na farmu, ali tvoji dinosaurusi su srećni i nisu pošli s njim!',
    'dir.n': 'na severu',
    'dir.e': 'na istoku',
    'dir.s': 'na jugu',
    'dir.w': 'na zapadu',
    'msg.raid.took':
      '😢 Krivolovac je odveo tužnog {species:emoji} {species:acc} u svoj logor ⛺ — on je {dir}, {dist} m od farme. Oslobodi ga iz kaveza!',
    'quest.free': 'Oslobodi logor krivolovaca ⛺',
    'quest.photoKinds': 'Fotografiši {n} vrste koje još nisi snimao 📷',
    'quest.photoNight': 'Fotografiši dinosaurusa noću 📷🌙',
    'quest.photoSleep': 'Fotografiši kako spava {species:emoji} {species} 📷💤',
    'ui.work.wireOn': 'žica sa strujom',
    'ui.work.wireOff': 'žica bez struje',
    'ui.work.lockTry': 'na svom mestu: {exact}, na drugom mestu: {present}',
    'ui.work.lockNow': 'tvoja šifra',
    'ui.work.erase': 'obriši',
    'ui.work.lockHelp':
      '🟢 pravi znak na pravom mestu · 🟡 pravi znak na drugom mestu · ⚪ nijedan',
    'ui.hud.raid': '🦹 Krivolovac ide ka farmi!',
    'ui.field.camp': '⛺ Brava kaveza',
    'prompt.flask': '{@E} — pogledaj svetleću epruvetu 🧪',
    'msg.flask.found':
      '🧪 U ovoj epruveti spava redak dinosaurus! Laboratorija je davno napuštena, a epruveta ima težak katanac. Reši zadatak da je otvoriš.',
    'msg.flask.empty': '🧪 Epruveta je sada prazna: njen dinosaurus živi na tvojoj farmi.',
    'msg.flask.opened':
      '🧪 Epruveta se otvorila! {species:emoji} Unutra je spavala beba {species:lc} {colorTag}. Već je na farmi — nađi joj tor i nahrani je!',
    'ui.field.flask': '🧪 Epruveta napuštene laboratorije',
    'ui.labs.opened': '🧪 Otvorenih napuštenih laboratorija: {n}',
    'ui.labs.hint':
      'U svakom biomu može da se krije jedna napuštena laboratorija, a u njenoj svetlećoj epruveti spava redak dinosaurus. Traži 🧪 na kompasu!',
    'ui.field.crate': '🔌 Struja sefa',
    'ui.field.leave': '🚶 Odmakni se',
    'ui.field.done': '👍 Gotovo',
    'ui.finale.title': '🏆 Čuvar doline',
    'ui.finale.text':
      'Oslobodio si sve logore i Mračni grad. Vođa krivolovaca je pobegao glavom bez obzira, krivolovci su zauvek otišli iz doline, a dinosaurusi su bezbedni! Na farmi je slavlje 🎉',
    'ui.finale.go': 'Igraj dalje 🦕',
    'msg.star.dream':
      '🌟 Šesta zvezdica! Tvoja farma je sada „Rezervat snova“! Boljeg rezervata nema u celoj dolini.',
    'guide.dark.yard':
      'U dvorištu Mračnog grada spavaju čuvari 🦖: uspavljuj ih redom — od najmanjeg do najvećeg',
    'guide.dark.tower': 'Dvorište spava! Otvori bravu vođine kule 🗼 kod kapije Mračnog grada',
    'goal.dark': '🏯 Prvo oslobodi Mračni grad — onda se otvara šesta zvezdica „Rezervat snova“',
    'msg.dark.gate':
      '🏯 Kapiju Mračnog grada drži lukava struja. Provedi struju kroz žice i kapija će se otvoriti!',
    'msg.dark.gateOpen':
      '🚪 Kapija se otvorila! U dvorištu su vođini čuvari: raptor, dilofosaurus, karnotaurus i T-reks. Savet: uspavljuj ih od najmanjeg do najvećeg — inače će se svi probuditi!',
    'msg.dark.yard':
      '🦖 U dvorištu su čuvari budni ({n})! Uspavaj ih strelicama — od najmanjeg do najvećeg.',
    'msg.dark.wake':
      '😠 Ups! {species:emoji} se probudio prerano i probudio celo dvorište! Počni ispočetka: od najmanjeg čuvara.',
    'msg.dark.tower':
      '🗼 Celo dvorište spava! Pred tobom je vođina kula sa velikom bravom na šifru. Pogodi šifru!',
    'ui.field.gate': '🚪 Kapija Mračnog grada',
    'msg.dark.door':
      '🚪 Dvorište spava! Vođa je zaključao svoja vrata bravom sa šifrom. Čuvari su ispustili poruke o šifri — pročitaj ih i odgonetni!',
    'msg.dark.doorOpen':
      '🏃 Vrata su se uz škripu otvorila! Vođa je iskočio kroz prozor i beži po zidu do svoje kule 🗼. Pritisni E kod kapije još jednom da ga stigneš!',
    'ui.field.door': '🚪 Vođina vrata',
    'guide.dark.door':
      'Dvorište spava! Otvori vođina vrata kod kapije Mračnog grada: poruke čuvara otkrivaju šifru 📝',
    'ui.clue.title': '📝 Poruke koje su čuvari ispustili:',
    'ui.clue.at': '{sym} stoji na mestu {pos}.',
    'ui.clue.notAt': '{sym} je u šifri, ali nije na mestu {pos}.',
    'ui.clue.out': '{sym} nema u šifri.',
    'ui.clue.leftOf': '{first} stoji negde levo od {second}.',
    'ui.field.tower': '🗼 Brava vođine kule',
    'ui.finale.legend':
      '🐲 Vođa je u kuli krio legendarnog {species:acc}! Sada živi na tvojoj farmi. Takvog dinosaurusa nema nigde na svetu.',
    'ui.finale.next':
      'Možeš da igraš dalje: osvoji šestu zvezdicu „Rezervat snova“ 🌟, sve vrste za Dinopediju, retke boje i nove vrste iz laboratorije 🧪.',
    'ui.trophy.title': '🏆 Polica trofeja',
    'ui.trophy.camps': '⛺ Oslobođenih logora: {have} od {need}',
    'ui.trophy.dark': '🏯 Mračni grad je slobodan',
    'ui.trophy.legend': '{emoji} Legendarni {species}',
    'ui.trophy.stars': '⭐ Zvezdica farme: {have} od {need}',
    'ui.trophy.species': '📖 Vrsta u Dinopediji: {have} od {need}',
    'ui.trophy.colors': '✨ Pronađenih retkih boja: {n}',
    'ui.trophy.hybrids': '🧪 Novih vrsta iz laboratorije: {n}',
    'ui.farm.dreamStar': 'Do 6. zvezdice „Rezervat snova“ 🌟:',
    'ui.pedia.legend': '🐲 Legenda',
    'ui.farm.night':
      '🌙 Noću krivolovci mogu doći po tužnog dinosaurusa. Oteraće ih 🗼 osmatračnica, 🛡️ dinosaurus-čuvar (ankilosaurus, stegosaurus…) ili 🌟 veliki grabljivac — zvezda farme — ili sam uspavaj njihovog grabljivca.',
    'ui.farm.guarded': '✅ Farma je čuvana.',

    'ui.newGame': '🔄 Nova igra',
    'ui.newGameConfirm': 'Započeti novu igru? Sačuvana igra će nestati.',
    'ui.language': 'Jezik',
    'ui.farmSign': '🏡 Farma',
    'ui.farmBoard': '📋 Tabla',
    'ui.kassa': '🎟️ Blagajna',
    'ui.city.title': '🏕️ Istraživački kamp',
    'ui.tab.quests': '📋 Zadaci',
    'ui.tab.nest': '🪺 Gnezdo',
    'ui.tab.shop': '🏪 Prodavnica',
    'ui.tab.work': '🧩 Zagonetke',
    'ui.tab.pedia': '📖 Dinopedija',
    'ui.inv.coins': 'Novčići',
    'ui.inv.food': 'Meso i riba (hrana za mesojede)',
    'ui.inv.veg': 'Šargarepa i bobice (hrana za biljojede)',
    'ui.inv.feasts': 'Veliki obrok',
    'ui.inv.darts': 'Strelice',
    'ui.inv.planks': 'Daske',
    'ui.inv.metal': 'Gvožđurija',
    'ui.inv.eggs': 'Jaja',
    'ui.inv.babies': 'Bebe',
    'ui.inv.adults': 'Odrasli dinosaurusi',
    'ui.bag': '🎒 Ranac',
    'ui.bag.open': 'Otvori ranac: šta imaš i čemu služi',
    'ui.bag.coins':
      'Za novčiće se kupuju stvari u šatoru-prodavnici. Dobijaš ih za zagonetke u šatoru „Zagonetke“, za karte na blagajni i za zadatke.',
    'ui.bag.food':
      'Hrana za mesojede: stavi je u hranilice njihovih tora. Nalazi se u šumi, lovi u jezercetu ili kupuje u prodavnici.',
    'ui.bag.veg':
      'Hrana za biljojede: stavi je u hranilice njihovih tora. Bobice se beru u šumi, šargarepa raste u bašti, a prodaje se i u prodavnici.',
    'ui.bag.feasts': 'Beba koja pojede veliki obrok odmah odraste. Kupuje se u prodavnici.',
    'ui.bag.darts':
      'Strelice za spavanje: dinosaurus zaspi i možeš ga odneti na farmu. Još strelica ima u prodavnici i za zadatke.',
    'ui.bag.planks':
      'Za gradnju na farmi. Poseci drvo sekirom 🪓: stani pored njega i pritisni E. Ostaće panj, a za tri dana drvo ponovo izraste.',
    'ui.bag.metal':
      'Za velike građevine. Kopaj žice rude pijukom ⛏️ u rudnicima u stenama (žica ponovo izraste za dan) ili ga kupi u prodavnici.',
    'ui.bag.eggs': 'Stavi jaje u gnezdo u kampu i iz njega će se izleći beba.',
    'ui.bag.babies': 'Hrani bebe u gnezdu dok ne odrastu.',
    'ui.bag.adults': 'Odrasli dinosaurusi u torovima donose zvezdice farmi.',
    'ui.bag.keys': '⌨️ Dugmad',
    'ui.bag.close': '✕ Zatvori',
    'ui.journal': '📔 Dnevnik',
    'ui.journal.tab.bag': '🎒 Ranac',
    'ui.journal.tab.books': '📚 Knjige',
    'ui.journal.tab.pedia': '📖 Dinopedija',
    'ui.journal.tab.photos': '📷 Fotografije',
    'ui.journal.tab.trophies': '🏆 Trofeji',
    'ui.journal.keys': 'Q / E — listaj kartice · J — zatvori',
    'ui.journal.keys.pad': 'LB / RB — listaj kartice · B — zatvori',
    'ui.journal.open': 'Otvori dnevnik: ranac, knjige, fotografije i trofeje (J)',
    'ui.settings': '⚙️ Podešavanja',
    'ui.settings.open': 'Podešavanja: jezik, grafika, zvuk i nova igra',
    'ui.quality': 'Grafika',
    'ui.quality.auto': '🤖 Auto',
    'ui.quality.ultra': '✨ Lepo',
    'ui.quality.high': '🙂 Obično',
    'ui.quality.low': '⚡ Brzo',
    'ui.sound': 'Zvuk',
    'ui.sound.on': '🔊 Sa zvukom',
    'ui.sound.mute': '🔇 Bez zvuka',
    'ui.sound.volume': 'Jačina zvuka',
    'ui.sound.land': '🌿 Zvuci prirode',
    'ui.gfx.title': '🖥️ Grafika sada',
    'ui.gfx.fps': '🎞️ Sličica u sekundi: {n}',
    'ui.gfx.frame': '⏱️ Sličica: {avg} ms, najduža {worst} ms',
    'ui.gfx.level': '🎨 Sada: {level}',
    'ui.gfx.byItself': '🤖 Auto',
    'ui.gfx.byHand': '✋ izabrano ručno',
    'ui.gfx.wait': '🤖 Merenje za {n} s',
    'ui.gfx.measured': '🤖 Merenje: {n} sličica u sekundi → {level}',
    'ui.gfx.stay': '🤖 Merenje: {n} sličica u sekundi → ostaje',
    'ui.gfx.screen': '🔺 Na ekranu: {tri} trouglova, {calls} crtanja',
    'ui.gfx.world': '🧱 Svet: {loaded} delova od {wanted}',
    'ui.gfx.memory': '💾 Memorija: {geo} oblika, {tex} slika, {prog} šejdera',
    'ui.gfx.heap': '💾 Stranica: {mb} MB',
    'ui.gfx.gpu': '🎮 Grafička kartica: {name}',
    'ui.gfx.gpuWorks': '✅ grafička kartica crta',
    'ui.gfx.gpuChip': '🔹 ugrađena u procesor',
    'ui.gfx.gpuNone': '🐢 nema grafičke kartice: crta procesor',
    'ui.gfx.gpuLost': '🐢 pregledač crta bez grafičke kartice',
    'ui.gfx.gpuUnknown': '❔ nepoznato',
    'ui.gfx.draw': '🖼️ Veličina slike: {w}×{h}',
    'ui.gpu.lost':
      '🐢 Pregledač sada crta bez grafičke kartice. Zatvori ga potpuno i otvori ponovo — biće brže.',
    'ui.gpu.none':
      '🐢 Ovaj računar crta igru bez grafičke kartice. Na „⚡ Brzo“ igra će ići glatko.',
    'ui.gpu.toFast': 'Prebaci na „⚡ Brzo“',
    'ui.gpu.keep': 'Ostavi',
    'ui.gpu.ok': 'Razumem',
    'ui.gfx.hide': 'F1 — sakrij',
    'ui.help.graphics': 'F1 — grafika',
    'ui.help.all': 'H — svi saveti',
    'ui.help.allPad': '🎮 Back — ranac i sva dugmad',
    'ui.hud.stars': 'Zvezdice farme',
    'ui.hud.farm': 'Farma',
    'ui.hud.courage': 'Hrabrost',
    'ui.hud.riding': '{species:emoji} Jašeš dinosaurusa · {@R} — siđi',
    'ui.hud.target': '{@FIRE} — strelica',
    'ui.pad.on': '🎮 Džojstik je povezan — igraj dugmićima!',
    'ui.pad.off': '🎮 Džojstik nije povezan — opet tastatura i miš',
    'ui.pad.badge': 'Džojstik je povezan',
    'ui.help.keys':
      'WASD — hodaj · Shift — trči · Razmak — strelica · F — oblak · T — mreža · E — radnja · B — gradnja · R — jahanje · V — kamera · 🖱️ vuci mišem — razgledaj okolo i pogledaj nebo · P — foto · M — mapa · J — dnevnik',
    'ui.help.pad':
      '🎮 Palica — hodaj · LT — trči · RT — strelica · A — radnja · X — oblak · ↓ — mreža · Y — jahanje · Start — gradnja · R3 — kamera · desna palica — razgledaj okolo, LT + desna palica — bliže/dalje · LB — foto · L3 — mapa · Back — dnevnik',
    'ui.camera.normal': '🎥 Pogled: iza junaka (V — promeni, točkić — bliže ili dalje)',
    'ui.camera.close': '🎥 Pogled: izbliza (V — promeni, točkić — bliže ili dalje)',
    'ui.camera.high': '🎥 Pogled: odozgo, kao ptica (V — promeni, točkić — bliže ili dalje)',
    'ui.camera.first': '👀 Pogled: očima junaka — niši krstićem u sredini (V — promeni)',
    'ui.build.toolbar': 'Gradnja',
    'ui.build.remove': 'Ukloni',
    'ui.build.removeCost': 'sve se vraća',
    'ui.build.move': 'Pomeri',
    'ui.build.moveCost': 'besplatno',
    'ui.build.group.pens': 'Torovi',
    'ui.build.group.care': 'Hrana i nega',
    'ui.build.group.beauty': 'Lepota',
    'ui.build.group.grand': 'Raskoš',
    'ui.build.group.special': 'Posebno',
    'ui.build.keys':
      'Tab — kartice · 1…9 — izaberi · Z/C — listaj · Q — okreni · X — ukloni · M — pomeri · B — završi gradnju',
    'ui.build.pad':
      '🎮 A — napravi · LB/RB — kartice · RT — dalje · X — okreni · Y — ukloni · Back — pomeri · B — završi',
    'ui.build.stars': '{stars} ⭐',
    'key.space': 'Razmak',
    'ui.map': 'Mapa',
    'ui.lens': 'Šta karta pokazuje',
    'ui.lens.open': 'Lupa: šta karta pokazuje (L)',
    'ui.lens.all': 'Sve',
    'ui.lens.main': 'Samo glavno',
    'ui.lens.locked': 'Uvek se vidi, da se ne izgubiš',
    'ui.help.title': 'Dugmad',
    'ui.help.group.move': '🚶 Hodanje',
    'ui.help.group.hunt': '💉 Hvatanje',
    'ui.help.group.do': '🔨 Rad',
    'ui.help.group.more': '📷 Fotke i prozori',
    'ui.help.open': 'Sva dugmad (H)',
    'ui.help.lens': 'L — lupa za kartu',
    'ui.help.close': 'H — zatvori',
    'ui.pages.prev': 'Prethodna strana (←)',
    'ui.pages.next': 'Sledeća strana (→)',
    'ui.pages.of': 'Strana {n} od {total}',
    'msg.help.first': '⌨️ Pritisni H i videćeš sva dugmad (ili ❓ gore).',
    'ui.notes.dismiss': 'Klikni da skineš poruku (ili N)',
    'ui.help.note': 'N — skini poruku',
    'ui.help.bare': 'Z — sakrij interfejs (i vrati)',
    'ui.bare.hint': '{@Z} — vrati interfejs',
    'ui.compass.n': 'S',
    'ui.km': '{n}km',
    'ui.m': '{n}m',
    'ui.shop.buy': 'Kupi za 🪙{price}',
    'msg.collection': 'Kolekcija je skupljena: {emoji} {name}! Nagrada: 🪙{coins} i još nešto.',
    'ui.collection.title': '🏆 Kolekcije',
    'ui.collection.about': 'Skupljaj cele komplete u Dinopediji i dobij nagradu.',
    'ui.collection.done': '✓ skupljeno',
    'ui.collection.progress': '{have} od {need}',
    'ui.collection.flyers': 'Svi leteći',
    'ui.collection.sea': 'Svi morski gušteri',
    'ui.collection.predators': 'Svi grabljivci',
    'ui.collection.rainbow': 'Duga: svih 6 boja jedne vrste',
    'ui.collection.rare': 'Sve retke vrste',
    'ui.collection.everyone': 'Svi-svi: cela Dinopedija',
    'ui.finale.show': '🎆 Mračni grad je slobodan! Dinosaurusi izlaze kroz kapiju…',
    'ui.finale.skip': '⏭ Preskoči',
    'ui.newKind.title': 'Nova vrsta!',
    'ui.newKind.pedia': 'Sada je u tvojoj Dinopediji. 📖',
    'ui.newKind.ok': 'Ura!',
    'ui.collection.neighbours': 'Komšije dinosaurusa',
    'ui.pedia.notDino': '🐾 Nije dinosaurus: {kin}. Živeo je u isto vreme kad i dinosaurusi.',
    'ui.kin.ptero': 'leteći gušter, pterosaurus',
    'ui.kin.sea': 'morski gušter',
    'ui.kin.croc': 'krokodil',
    'ui.kin.mammal': 'krznati sisar, kao mi',
    'ui.kin.amphibian': 'vodozemac, rođak žaba',
    'ui.kin.lizard': 'gušter',
    'ui.kin.turtle': 'kornjača',
    'ui.collection.reward': 'Nagrada: {what}',
    'ui.shop.wardrobe': '👕 Garderoba: šeširi i rančevi',
    'ui.shop.wardrobeAbout': 'Kupiš jednom, nosiš kad hoćeš.',
    'ui.look': '🧒 Ko je istraživač?',
    'ui.look.about': 'Besplatno, i možeš da promeniš kad god hoćeš.',
    'ui.look.boy': '👦 Dečak',
    'ui.look.girl': '👧 Devojčica sa pletenicama',
    'ui.look.jacket': 'Boja jakne:',
    'ui.shop.wear': 'Obuci',
    'ui.shop.wearing': '✓ Nosiš',
    'ui.outfit.hat.safari': 'Safari šešir',
    'ui.outfit.hat.cap': 'Kačket',
    'ui.outfit.hat.top': 'Cilindar',
    'ui.outfit.hat.hood': 'Dino kapuljača',
    'ui.outfit.hat.crown': 'Kruna',
    'ui.outfit.pack.leather': 'Kožni ranac',
    'ui.outfit.pack.dino': 'Dino ranac',
    'ui.outfit.pack.rocket': 'Ranac-raketa (samo za lepotu)',
    'ui.outfit.pack.golden': 'Zlatni ranac',
    'ui.shop.short': 'nedostaje 🪙{n} — zaradi na Zagonetkama 🧩',
    'ui.shop.landMax': 'farma je već najveća',
    'ui.shop.landLocked': 'prodaje se od {stars} ⭐',
    'ui.quests.hint':
      'Naučnicima i rendžerima u kampu treba pomoć. Ispuni zadatak — i dobićeš nagradu!',
    'ui.quests.progress': '{have} od {need}',
    'ui.quests.reward': 'Nagrada: {reward}',
    'ui.quests.claim': '🎁 Uzmi nagradu',
    'ui.quests.notYet': '⏳ Još nije gotovo',
    'ui.nest.empty':
      'Gnezdo je prazno. Jaja 🥚 donosi farma: srećan par u toru, pastir 🐕 ili laboratorija 🧪. Jaje možeš naći i u starim gnezdima 🪺, dobiti za pun komplet u Dinopediji ili u muzeju.',
    'ui.nest.rare': '✨ Retko',
    'ui.nest.colorBaby': '{color:emoji} {color} beba!',
    'ui.nest.hatchIn': 'Izleže se za {n} {n#korak|koraka|koraka}',
    'ui.nest.baby': '(beba)',
    'ui.nest.adult': '💪 Odrastao',
    'ui.nest.fedAria': 'Nahranjen {have} od {need}',
    'ui.nest.feed': 'Nahrani {food}',
    'ui.nest.feast': 'Veliki obrok 🥩',
    'ui.pedia.found':
      'Pronađeno vrsta: {have} od {need}. Retke boje ✨❄️🦓🐆🖤 su u dolini veoma retke!',
    'ui.pedia.unknown': '???',
    'ui.work.intro':
      'Reši zagonetku i dobij novčiće! Laka — 🪙{easy}, teška — 🪙{hard}, a ako je rešiš u malo poteza, još +🪙{bonus}.',
    'ui.work.easy': 'Laka',
    'ui.work.hard': 'Teška',
    'ui.work.easyLc': 'laka',
    'ui.work.hardLc': 'teška',
    'ui.work.moves': 'Poteza: {n}',
    'ui.work.again': 'Još jednu! 🧩',
    'ui.work.other': 'Izaberi drugu',
    'ui.work.giveUp': 'Odustani i izaberi drugu',
    'ui.work.empty': 'prazno',
    'ui.work.tile': 'pločica {n}',
    'ui.work.volcanoOn': 'vulkan izbacuje lavu',
    'ui.work.volcanoOff': 'vulkan spava',
    'ui.work.cardDown': 'zatvorena kartica',
    'ui.farm.nextStar': 'Do {stars}. zvezdice:',
    'ui.farm.more': 'ℹ️ Više o noći i čuvarima',
    'ui.farm.allStars':
      '🏆 Farma ima svih šest zvezdica — to je „Rezervat snova“! Ti si pravi čuvar doline.',
    'ui.farm.visitors': '🎟️ Posetilaca: {n} · u blagajni 🪙{coins} — uzmi kod blagajne ({@E})',
    'ui.farm.buildKassa': '🎟️ Napravi blagajnu — doći će posetioci i plaćaće novčićima!',
    'ui.farm.kassaLocked': '🎟️ Blagajna za posetioce se otvara na {stars} ⭐.',
    'ui.farm.empty':
      'Farma je za sada prazna. Izađi u šumu, priđi farmi pored kuće i pritisni {@B} — napravi tor 🌿.',
    'ui.farm.pen': '{item:emoji} {item} br. {no} · {n}/{cap} · hranilica {food} {stock}',
    'ui.farmMenu.board': '📋 Tabla farme',
    'ui.farmMenu.close': 'Zatvori',
    'ui.dino.lives': 'Živi: {item:emoji} {item:lc} br. {n}',
    'ui.dino.ride': '🐎 Jaši',
    'ui.dino.noRide.species':
      '🐾 Na njemu ne možeš da jašeš: junaka nose samo odrasli 🦖 raptor i 🦕 dugovrati.',
    'ui.dino.noRide.young': '🍼 Još je mali. Kad poraste — moći ćeš da ga jašeš!',
    'ui.dino.noRide.pen': '🏠 Prvo ga smesti u tor — onda ćeš moći da ga jašeš.',
    'ui.dino.rideOff': '🐎 Siđi',
    'ui.dino.moveTo': '🔁 Preseli u drugi tor:',
    'ui.dino.penTo': '{item:emoji} br. {n} · {living}/{cap} {who}',
    'ui.dino.noRoom':
      'U drugim torovima ({item:emoji} {item:lc}) nema mesta. Napravi još jedan ili prvo preseli nekoga.',
    'ui.dino.why': 'Prijateljima iste vrste je veselije u istom toru 💕',
    'ui.farm.help': '⚠️ Treba pomoć',
    'ui.farm.allGood': '✅ Na farmi je sve u redu!',
    'ui.farm.buildTrough': '💧 Postavi pojilo — pojaviće se tačno ispred tebe',
    'ui.alert.food': '{food} {item} br. {n}: hranilica je skoro prazna — stavi hranu u nju',
    'ui.alert.water': '💧 {item} br. {n}: nema šta da se pije — napravi pojilo unutar tora',
    'ui.alert.sad': '😢 {item} br. {n}: neko je tužan — pogledaj šta mu nedostaje',
    'ui.alert.room':
      '🏠 {item} br. {n}: stiže jaje, a za bebu nema mesta — preseli nekoga ili napravi još jedan tor',
    'ui.alert.homeless': '🏡 Bez tora: {n} — treba im tor za njihovu vrstu',
    'ui.farm.egg': '💕 uskoro jaje {pct}%',
    'ui.farm.eggNoRoom': '💕 nema mesta za bebu',
    'ui.farm.penEmpty': 'Prazno. Uhvati dinosaurusa — sam će doći ovde.',
    'ui.farm.waiting': '🧺 Čekaju svoj tor',
    'ui.farm.about':
      'Dinosaurusi su srećni kad su siti, kad imaju pojilo 💧 i igralište 🎾, druga svoje vrste i lepotu u blizini 🌳🌸. Srećni odrasli rade, a dvoje iste vrste u toru ponekad snesu jaje 💕.',
    'ui.farm.baby': '(beba)',
    'ui.farm.happy': '{mood} sreća {n}',
    'ui.farm.fullness': 'Sitost {n}%',
    'ui.farm.riding': '🏇 jašeš ga',
    'ui.farm.homeless': '{home} — napravi ga na farmi ({@B})',
    'ui.farm.babyRoom':
      '🐣 nema mesta u toru {item:emoji} — napravi još jedan ({@B}). U toru najviše {n} mladunca',
    'ui.farm.job': '{job:emoji} {job}: {job:about} — {status}',
    'ui.need.food': 'gladan je — stavi hranu u hranilicu',
    'ui.need.water': 'želi pojilo 💧',
    'ui.need.play': 'želi da se igra 🎾',
    'ui.need.friend': 'nedostaje mu drug iste vrste',
    'ui.need.beauty': 'nema lepote u blizini 🌸',
    'ui.job.baby': 'kad poraste — počeće da radi',
    'ui.job.homeless': 'radiće kad se useli na farmu',
    'ui.job.sad': 'ne radi: treba sreća {n}+',
    'ui.job.working': 'radi!',
    'ui.job.made': 'radi! Već je doneo: {n}',
    'ui.log.title': '🗒️ Zapisnik za odrasle ({n} {n#zapis|zapisa|zapisa})',
    'ui.log.download': '💾 Preuzmi zapisnik',
    'ui.log.copy': '📋 Kopiraj',
    'ui.log.clear': '🗑️ Obriši',
    'ui.log.downloaded': 'Fajl je preuzet.',
    'ui.log.copied': 'Kopirano!',
    'ui.log.copyFailed': 'Kopiranje nije uspelo — preuzmi fajl.',
    'ui.log.confirmClear': 'Obrisati ceo zapisnik igre?',
    'ui.log.cleared': 'Zapisnik je obrisan.',
  },
  species: {
    trex: {
      name: 'T-reks',
      acc: 'T-reksa',
      ins: 'T-reksom',
      about: 'glasno riče i juri sve redom',
    },
    longneck: {
      name: 'Dugovrati',
      acc: 'dugovratog',
      ins: 'dugovratim',
      about: 'ogroman i dobar, dohvata vrhove drveća',
    },
    raptor: {
      name: 'Raptor',
      acc: 'raptora',
      ins: 'raptorom',
      about: 'brz i lukav, lovi u čoporu',
    },
    triceratops: {
      name: 'Triceratops',
      acc: 'triceratopsa',
      ins: 'triceratopsom',
      about: 'tri roga i velika kragna',
    },
    ptero: {
      name: 'Pterodaktil',
      acc: 'pterodaktila',
      ins: 'pterodaktilom',
      about: 'leti iznad jezera i lovi ribu',
    },
    ankylo: {
      name: 'Ankilosaurus',
      acc: 'ankilosaurusa',
      ins: 'ankilosaurusom',
      about: 'oklop i rep-buzdovan, spor',
    },
    spino: {
      name: 'Spinosaurus',
      acc: 'spinosaurusa',
      ins: 'spinosaurusom',
      about: 'jedro na leđima, živi kraj vode',
    },
    iguanodon: {
      name: 'Iguanodon',
      acc: 'iguanodona',
      ins: 'iguanodonom',
      about: 'umesto kandže na palcu ima šiljak',
    },
    gallimimus: {
      name: 'Galimimus',
      acc: 'galimimusa',
      ins: 'galimimusom',
      about: 'trči brzo kao noj',
    },
    maiasaura: {
      name: 'Majasaura',
      acc: 'majasauru',
      ins: 'majasaurom',
      about: '„gušter dobra mama“: brine o mališanima',
    },
    stegosaurus: {
      name: 'Stegosaurus',
      acc: 'stegosaurusa',
      ins: 'stegosaurusom',
      about: 'velike ploče na leđima i šiljci na repu',
    },
    allosaurus: {
      name: 'Alosaurus',
      acc: 'alosaurusa',
      ins: 'alosaurusom',
      about: 'veliki lovac sa rožićima iznad očiju',
    },
    microraptor: {
      name: 'Mikroraptor',
      acc: 'mikroraptora',
      ins: 'mikroraptorom',
      about: 'mali dinosaurus sa četiri krila od perja',
    },
    pachy: {
      name: 'Pahicefalosaurus',
      acc: 'pahicefalosaurusa',
      ins: 'pahicefalosaurusom',
      about: 'ima debelu koštanu kupolu na glavi',
    },
    deinonychus: {
      name: 'Dejnonihus',
      acc: 'dejnonihusa',
      ins: 'dejnonihusom',
      about: '„strašna kandža“: velika kandža-srp na svakoj nozi',
    },
    troodon: {
      name: 'Troodon',
      acc: 'troodona',
      ins: 'troodonom',
      about: 'jedan od najpametnijih dinosaurusa, velike oči',
    },
    quetzal: {
      name: 'Kecalkoatlus',
      acc: 'kecalkoatlusa',
      ins: 'kecalkoatlusom',
      about: 'leteći džin veličine malog aviona',
    },
    rhampho: {
      name: 'Ramforinhus',
      acc: 'ramforinhusa',
      ins: 'ramforinhusom',
      about: 'mali letač sa dugim repom i rombom na vrhu',
    },
    styraco: {
      name: 'Stirakosaurus',
      acc: 'stirakosaurusa',
      ins: 'stirakosaurusom',
      about: 'kruna od šiljaka na okovratniku i veliki rog na nosu',
    },
    plesio: {
      name: 'Pleziosaurus',
      acc: 'pleziosaurusa',
      ins: 'pleziosaurusom',
      about: 'morski gmizavac sa dugim vratom i četiri peraja',
    },
    mosa: {
      name: 'Mozasaurus',
      acc: 'mozasaurusa',
      ins: 'mozasaurusom',
      about: 'džinovski morski gušter, kralj vode',
    },
    ichthyo: {
      name: 'Ihtiosaurus',
      acc: 'ihtiosaurusa',
      ins: 'ihtiosaurusom',
      about: 'morski gmizavac koji liči na delfina',
    },
    protocera: {
      name: 'Protoceratops',
      acc: 'protoceratopsa',
      ins: 'protoceratopsom',
      about: 'mali, sa kljunom i malim okovratnikom',
    },
    oviraptor: {
      name: 'Oviraptor',
      acc: 'oviraptora',
      ins: 'oviraptorom',
      about: 'pernati dinosaurus sa krestom, leži na jajima',
    },
    carno: {
      name: 'Karnotaurus',
      acc: 'karnotaurusa',
      ins: 'karnotaurusom',
      about: '„bik mesojed“: rogovi kao kod bika, sićušne ruke',
    },
    argentino: {
      name: 'Argentinosaurus',
      acc: 'argentinosaurusa',
      ins: 'argentinosaurusom',
      about: 'jedna od najvećih životinja koje su hodale po zemlji',
    },
    paraso: {
      name: 'Parasaurolofus',
      acc: 'parasaurolofusa',
      ins: 'parasaurolofusom',
      about: 'trubi kroz dugu cev na glavi',
    },
    baryonyx: {
      name: 'Barioniks',
      acc: 'barioniksa',
      ins: 'barioniksom',
      about: 'lovi ribu velikom kandžom i dugim čeljustima',
    },
    edmonto: {
      name: 'Edmontosaurus',
      acc: 'edmontosaurusa',
      ins: 'edmontosaurusom',
      about: 'dinosaurus pačjeg kljuna sa stotinama zuba',
    },
    diplodocus: {
      name: 'Diplodokus',
      acc: 'diplodokusa',
      ins: 'diplodokusom',
      about: 'veoma dug vrat i rep kao bič',
    },
    compy: {
      name: 'Kompsognatus',
      acc: 'kompsognatusa',
      ins: 'kompsognatusom',
      about: 'veličine kokoške, trči u malim grupama',
    },
    dilopho: {
      name: 'Dilofosaurus',
      acc: 'dilofosaurusa',
      ins: 'dilofosaurusom',
      about: 'dve tanke kreste na glavi',
    },
    cryolopho: {
      name: 'Kriolofosaurus',
      acc: 'kriolofosaurusa',
      ins: 'kriolofosaurusom',
      about: '„gušter sa ledenom krestom“: kresta kao perčin',
    },
    leaellyna: {
      name: 'Lejelinasaura',
      acc: 'lejelinasauru',
      ins: 'lejelinasaurom',
      about: 'mala, okata, vidi u dugoj zimskoj noći',
    },
    edmontonia: {
      name: 'Edmontonija',
      acc: 'edmontoniju',
      ins: 'edmontonijom',
      about: 'oklop i veliki šiljci na ramenima',
    },
    therizino: {
      name: 'Terizinosaurus',
      acc: 'terizinosaurusa',
      ins: 'terizinosaurusom',
      about: 'kandže duge kao mač, ali jede samo biljke',
    },
    giganoto: {
      name: 'Giganotosaurus',
      acc: 'giganotosaurusa',
      ins: 'giganotosaurusom',
      about: 'džinovski lovac, veći čak i od T-reksa',
    },
    deinosuchus: {
      name: 'Deinosuhus',
      acc: 'deinosuhusa',
      ins: 'deinosuhusom',
      about: 'džinovski krokodil dug kao autobus',
    },
    archelon: {
      name: 'Arhelon',
      acc: 'arhelona',
      ins: 'arhelonom',
      about: 'morska kornjača velika kao auto',
    },
    repenomamus: {
      name: 'Repenomamus',
      acc: 'repenomamusa',
      ins: 'repenomamusom',
      about: 'krznena životinjica veličine jazavca',
    },
    koolasuchus: {
      name: 'Kulasuhus',
      acc: 'kulasuhusa',
      ins: 'kulasuhusom',
      about: 'ogroman vodozemac hladnih reka',
    },
    beelzebufo: {
      name: 'Belzebufo',
      acc: 'belzebufa',
      ins: 'belzebufom',
      about: '„đavolja žaba", velika kao lopta',
    },
    estesia: {
      name: 'Estezija',
      acc: 'esteziju',
      ins: 'estezijom',
      about: 'otrovni gušter pustinje Gobi',
    },
    tyrannotitan: {
      name: 'Tiranotitan',
      acc: 'tiranotitana',
      ins: 'tiranotitanom',
      about: 'legendarni div sa zlatnom krestom; krio ga je vođa krivolovaca',
    },
    amargasaurus: {
      name: 'Amargasaurus',
      acc: 'amargasaurusa',
      ins: 'amargasaurusom',
      about: 'dugovrati gušter sa dva reda visokih bodlji na vratu',
    },
    kentrosaurus: {
      name: 'Kentrosaurus',
      acc: 'kentrosaurusa',
      ins: 'kentrosaurusom',
      about: 'manji rođak stegosaurusa, sa bodljama na ramenima',
    },
    nigersaurus: {
      name: 'Nigersaurus',
      acc: 'nigersaurusa',
      ins: 'nigersaurusom',
      about: 'dugovrati gušter širokih usta kao usisivač, sa stotinama zuba',
    },
    utahraptor: {
      name: 'Jutaraptor',
      acc: 'jutaraptora',
      ins: 'jutaraptorom',
      about: 'najveći od svih raptora, sa ogromnom kandžom na svakoj nozi',
    },
    ceratosaurus: {
      name: 'Ceratosaurus',
      acc: 'ceratosaurusa',
      ins: 'ceratosaurusom',
      about: 'lovac sa rogom na nosu i koštanim pločicama na leđima',
    },
    megalosaurus: {
      name: 'Megalosaurus',
      acc: 'megalosaurusa',
      ins: 'megalosaurusom',
      about: 'prvi dinosaurus kome su ljudi dali ime, pre dvesta godina',
    },
    corythosaurus: {
      name: 'Koritosaurus',
      acc: 'koritosaurusa',
      ins: 'koritosaurusom',
      about: 'dinosaurus pačjeg kljuna sa okruglom krestom kao šlem',
    },
    lambeosaurus: {
      name: 'Lambeosaurus',
      acc: 'lambeosaurusa',
      ins: 'lambeosaurusom',
      about: 'dinosaurus pačjeg kljuna sa krestom u obliku sekire',
    },
    chasmosaurus: {
      name: 'Hazmosaurus',
      acc: 'hazmosaurusa',
      ins: 'hazmosaurusom',
      about: 'rogati dinosaurus sa ogromnom kragnom u kojoj su dva „prozora“',
    },
    psittacosaurus: {
      name: 'Psitakosaurus',
      acc: 'psitakosaurusa',
      ins: 'psitakosaurusom',
      about: '„gušter papagaj“: mali dinosaurus sa kljunom kao papagaj',
    },
    hypsilophodon: {
      name: 'Hipsilofodon',
      acc: 'hipsilofodona',
      ins: 'hipsilofodonom',
      about: 'mali brzi biljojed koji trči kao gazela',
    },
    yutyrannus: {
      name: 'Jutiranus',
      acc: 'jutiranusa',
      ins: 'jutiranusom',
      about: 'veliki pernati tiranin koji se perjem grejao u snežnim zimama',
    },
    suchomimus: {
      name: 'Suhomimus',
      acc: 'suhomimusa',
      ins: 'suhomimusom',
      about: '„nalik krokodilu“: ribolovac sa dugom njuškom kao u krokodila',
    },
    ouranosaurus: {
      name: 'Uranosaurus',
      acc: 'uranosaurusa',
      ins: 'uranosaurusom',
      about: 'biljojed sa jedrom na leđima, kao spinosaurus',
    },
    sauropelta: {
      name: 'Sauropelta',
      acc: 'sauropeltu',
      ins: 'sauropeltom',
      about: 'oklopljeni dinosaurus sa dugim bodljama na vratu i ramenima',
    },
    euoplocephalus: {
      name: 'Euoplocefalus',
      acc: 'euoplocefalusa',
      ins: 'euoplocefalusom',
      about: 'oklopljeni dinosaurus koji je imao oklop čak i na kapcima',
    },
    brachiosaurus: {
      name: 'Brahiosaurus',
      acc: 'brahiosaurusa',
      ins: 'brahiosaurusom',
      about: 'džin sa prednjim nogama dužim od zadnjih, kao žirafa',
    },
    apatosaurus: {
      name: 'Apatosaurus',
      acc: 'apatosaurusa',
      ins: 'apatosaurusom',
      about: 'težak dugovrati gušter sa repom kao bič',
    },
    camarasaurus: {
      name: 'Kamarasaurus',
      acc: 'kamarasaurusa',
      ins: 'kamarasaurusom',
      about: 'dugovrati gušter kratke četvrtaste glave i zuba kao kašike',
    },
    saltasaurus: {
      name: 'Saltasaurus',
      acc: 'saltasaurusa',
      ins: 'saltasaurusom',
      about: 'dugovrati gušter sa koštanim oklopom na leđima',
    },
    coelophysis: {
      name: 'Celofizis',
      acc: 'celofizisa',
      ins: 'celofizisom',
      about: 'jedan od prvih dinosaurusa: tanak, lak i brz, živeo je u čoporu',
    },
    herrerasaurus: {
      name: 'Hererasaurus',
      acc: 'hererasaurusa',
      ins: 'hererasaurusom',
      about: 'jedan od najstarijih lovaca među dinosaurusima',
    },
    eoraptor: {
      name: 'Eoraptor',
      acc: 'eoraptora',
      ins: 'eoraptorom',
      about: '„lovac zore“: jedan od prvih dinosaurusa, velik kao lisica',
    },
    dakotaraptor: {
      name: 'Dakotaraptor',
      acc: 'dakotaraptora',
      ins: 'dakotaraptorom',
      about: 'veliki pernati raptor, sused tiranosaurusa',
    },
    albertosaurus: {
      name: 'Albertosaurus',
      acc: 'albertosaurusa',
      ins: 'albertosaurusom',
      about: 'vitkiji rođak tiranosaurusa, možda je lovio u grupama',
    },
    daspletosaurus: {
      name: 'Daspletosaurus',
      acc: 'daspletosaurusa',
      ins: 'daspletosaurusom',
      about: '„strašni gušter“, bliski rođak tiranosaurusa',
    },
    tarbosaurus: {
      name: 'Tarbosaurus',
      acc: 'tarbosaurusa',
      ins: 'tarbosaurusom',
      about: 'azijski tiranosaurus sa još kraćim rukama',
    },
    majungasaurus: {
      name: 'Madžungasaurus',
      acc: 'madžungasaurusa',
      ins: 'madžungasaurusom',
      about: 'lovac sa ostrva Madagaskar sa malim rogom na glavi',
    },
    concavenator: {
      name: 'Konkavenator',
      acc: 'konkavenatora',
      ins: 'konkavenatorom',
      about: 'lovac sa čudnom grbom na leđima',
    },
    shunosaurus: {
      name: 'Šunosaurus',
      acc: 'šunosaurusa',
      ins: 'šunosaurusom',
      about: 'dugovrati gušter sa bodljikavim buzdovanom na kraju repa',
    },
    mamenchisaurus: {
      name: 'Mamenčisaurus',
      acc: 'mamenčisaurusa',
      ins: 'mamenčisaurusom',
      about: 'dinosaurus sa jednim od najdužih vratova: dug je kao pola njega',
    },
    centrosaurus: {
      name: 'Centrosaurus',
      acc: 'centrosaurusa',
      ins: 'centrosaurusom',
      about: 'rogati dinosaurus sa jednim velikim rogom na nosu, živeo je u ogromnim krdima',
    },
    pentaceratops: {
      name: 'Pentaceratops',
      acc: 'pentaceratopsa',
      ins: 'pentaceratopsom',
      about: '„petoroga glava“, sa jednom od najvećih glava među kopnenim životinjama',
    },
    einiosaurus: {
      name: 'Einiosaurus',
      acc: 'einiosaurusa',
      ins: 'einiosaurusom',
      about: 'rogati dinosaurus čiji je rog na nosu savijen nadole kao otvarač',
    },
    minmi: {
      name: 'Minmi',
      acc: 'minmija',
      ins: 'minmijem',
      about: 'mali oklopljeni dinosaurus iz Australije sa jednim od najkraćih imena',
    },
    gastonia: {
      name: 'Gastonija',
      acc: 'gastoniju',
      ins: 'gastonijom',
      about: 'bodljikav oklopljeni dinosaurus, kao ogroman jež',
    },
    tenontosaurus: {
      name: 'Tenontosaurus',
      acc: 'tenontosaurusa',
      ins: 'tenontosaurusom',
      about: 'biljojed sa veoma dugim, krutim repom',
    },
    muttaburrasaurus: {
      name: 'Mutaburasaurus',
      acc: 'mutaburasaurusa',
      ins: 'mutaburasaurusom',
      about: 'biljojed iz Australije sa velikom kvrgom na nosu',
    },
    pteranodon: {
      name: 'Pteranodon',
      acc: 'pteranodona',
      ins: 'pteranodonom',
      about: 'veliki letač bez zuba, sa dugom krestom unazad',
    },
    tapejara: {
      name: 'Tapejara',
      acc: 'tapejaru',
      ins: 'tapejarom',
      about: 'mali letač sa ogromnom šarenom krestom kao jedro',
    },
    dsungaripterus: {
      name: 'Džungaripterus',
      acc: 'džungaripterusa',
      ins: 'džungaripterusom',
      about: 'letač sa kljunom savijenim nagore kao pinceta, za školjke',
    },
    tupandactylus: {
      name: 'Tupandaktilus',
      acc: 'tupandaktilusa',
      ins: 'tupandaktilusom',
      about: 'letač čija je kresta bila viša od celog tela',
    },
    nyctosaurus: {
      name: 'Niktosaurus',
      acc: 'niktosaurusa',
      ins: 'niktosaurusom',
      about: 'letač sa krestom kao jelenski rogovi i bez prstiju na krilima',
    },
    anhanguera: {
      name: 'Anhanguera',
      acc: 'anhangueru',
      ins: 'anhanguerom',
      about: 'letač ribolovac sa oštrim zubima koji štrče iz dugog kljuna',
    },
    elasmosaurus: {
      name: 'Elasmosaurus',
      acc: 'elasmosaurusa',
      ins: 'elasmosaurusom',
      about: 'morski gušter sa vratom dužim od tela i repa zajedno',
    },
    liopleurodon: {
      name: 'Liopleurodon',
      acc: 'liopleurodona',
      ins: 'liopleurodonom',
      about: 'ogroman morski lovac velike glave i snažnih peraja',
    },
    tylosaurus: {
      name: 'Tilosaurus',
      acc: 'tilosaurusa',
      ins: 'tilosaurusom',
      about: 'džinovski morski gušter koji je udarao plen tvrdom njuškom',
    },
    kronosaurus: {
      name: 'Kronosaurus',
      acc: 'kronosaurusa',
      ins: 'kronosaurusom',
      about: 'morski džin kome je sama glava duga kao odrastao čovek',
    },
    dakosaurus: {
      name: 'Dakosaurus',
      acc: 'dakosaurusa',
      ins: 'dakosaurusom',
      about: 'morski krokodil sa perajima i repnim perajem kao u ribe',
    },
    sarcosuchus: {
      name: 'Sarkosuhus',
      acc: 'sarkosuhusa',
      ins: 'sarkosuhusom',
      about: '„superkrokodil“ dugačak kao autobus',
    },
    simosuchus: {
      name: 'Simosuhus',
      acc: 'simosuhusa',
      ins: 'simosuhusom',
      about: 'mali krokodil prćastog nosa koji je jeo biljke',
    },
    didelphodon: {
      name: 'Didelfodon',
      acc: 'didelfodona',
      ins: 'didelfodonom',
      about: 'mala krznena životinja, rođak oposuma, sa veoma jakim ugrizom',
    },
    castorocauda: {
      name: 'Kastorokauda',
      acc: 'kastorokaudu',
      ins: 'kastorokaudom',
      about: 'krzneni plivač sa pljosnatim repom kao dabar',
    },
    protostega: {
      name: 'Protostega',
      acc: 'protostegu',
      ins: 'protostegom',
      about: 'velika morska kornjača sa lakim, mekim oklopom',
    },
    metoposaurus: {
      name: 'Metoposaurus',
      acc: 'metoposaurusa',
      ins: 'metoposaurusom',
      about: 'pljosnati vodozemac kao džinovski daždevnjak, sa očima na temenu',
    },
    palaeosaniwa: {
      name: 'Paleosaniva',
      acc: 'paleosanivu',
      ins: 'paleosanivom',
      about: 'veliki varan koji je živeo među dinosaurusima',
    },
  },
  riddle: {
    trex: 'Ja sam kralj dalekih borova i stena. Zubi su mi kao banane, a ruke tako kratke da ne mogu da tapšem!',
    longneck: 'Viši sam od kuće i jedem vrhove drveća. Traži me na livadama odmah kod kuće.',
    raptor:
      'Brz sam i pametan i nikad ne šetam sam. Moja porodica se krije u šumi nedaleko od kuće.',
    triceratops: 'Tri roga na licu i štit na vratu. Pasem na livadama i u šumi.',
    ptero: 'Nemam perje, ali letim! Sedim na stenama i ronim u jezera po ribu.',
    ankylo: 'Leđa su mi oklop, a rep buzdovan. U šumama i borovima niko me ne grize.',
    spino:
      'Imam jedro na leđima i lovim ribu dugim čeljustima. Živim kraj velike vode, veoma daleko od kuće.',
    iguanodon:
      'Na palčevima imam oštre šiljke, kao male bodeže! Pasem na livadama nedaleko od kuće.',
    gallimimus:
      'Ličim na noja i trčim najbrže od svih! Uhvati me na livadama ili u pustinji — ako možeš.',
    maiasaura:
      'Moje ime znači „dobra mama“. Pravim gnezda i brinem o bebama. Traži me na livadama i u močvarama.',
    stegosaurus:
      'Imam velike ploče duž leđa i četiri šiljka na repu, a mozak mi je kao orah. Živim u šumama i džunglama.',
    allosaurus:
      'Ja sam veliki lovac sa rožićima iznad očiju i živeo sam mnogo pre T-reksa. Traži me u šumama, daleko od kuće.',
    microraptor:
      'Imam perje i na rukama i na nogama — čak četiri krila! Jedrim između drveća u šumama i džunglama.',
    pachy: 'Glava mi je tvrda kupola, kao šlem — bum! Živim u borovima i snežnim planinama.',
    deinonychus: 'Moje ime znači „strašna kandža“. Lovim sa porodicom u borovim šumama. Pazi!',
    troodon:
      'Imam velike oči i veliki mozak — jedan sam od najpametnijih dinosaurusa! Živim u borovima i u snegu.',
    quetzal:
      'Krila su mi široka kao kod malog aviona! Veoma sam redak i živim na stenama daleko, daleko.',
    rhampho: 'Imam dug rep sa malim rombom na kraju. Lovim ribu iznad jezera i močvara.',
    styraco: 'Nosim krunu od šiljaka i veliki rog na nosu. Šetam među stenama i livadama.',
    plesio:
      'Plivam sa četiri peraja i imam dug, dug vrat. Traži u dubokoj vodi jezera! Na farmi mi treba bazen.',
    mosa: 'Ja sam kralj vode — ogroman i zubat. Veoma sam redak i plivam u jezerima daleko od kuće.',
    ichthyo: 'Ličim na delfina, ali sam gmizavac! Skačem u dubokoj vodi jezera.',
    protocera: 'Mali sam, sa kljunom kao papagaj i malim okovratnikom. Kopam po pesku pustinje.',
    oviraptor: 'Mislili su da kradem jaja, a ja sam grejao svoja! Živim u pustinji i u šumama.',
    carno:
      'Imam rogove kao bik i najsićušnije ruke od svih. Brzo trčim po pustinji, daleko od kuće.',
    argentino:
      'Dug sam kao tri autobusa! Zemlja se trese kad hodam. Veoma sam redak i živim u pustinji, veoma daleko.',
    paraso: 'Imam dugu cev na glavi i trubim kao truba: tu-tuuu! Živim u močvarama.',
    baryonyx: 'Lovim ribu ogromnom kandžom i dugim čeljustima kao krokodil. Gazim po močvarama.',
    edmonto:
      'Usta su mi kao pačji kljun, ali imam stotine zuba! Hodam po močvarama, pa čak i po snegu.',
    diplodocus: 'Rep mi je kao dug bič — pucc! Jedem lišće u džungli.',
    compy: 'Veličine sam kokoške i trčim sa drugarima. Traži nas u džungli i šumama.',
    dilopho: 'Na glavi imam dve tanke kreste, kao dve lepeze. Krijem se u džungli.',
    cryolopho: 'Moja kresta liči na smešnu frizuru. Lovim u snežnim planinama, daleko od kuće.',
    leaellyna: 'Mala sam, velikih očiju i veoma dugog repa. Ne bojim se duge zimske noći u snegu.',
    edmontonia:
      'Sva sam u oklopu, a na ramenima imam velike šiljke. Hodam po borovima, šumama i snegu.',
    therizino: 'Kandže su mi duge kao mač, ali jedem samo lišće! Redak sam i živim kod vulkana.',
    giganoto:
      'Veći sam čak i od T-reksa! Veoma sam redak i hodam među vulkanima, veoma daleko od kuće.',
    deinosuchus:
      'Nisam dinosaurus, nego krokodil — ali tako ogroman da su me se plašili i dinosaurusi! Mirno ležim u močvarama i kraj jezera, daleko od kuće.',
    archelon:
      'Ja sam kornjača velika kao auto i veslam perajima kao krilima. Traži me u dubokim jezerima.',
    repenomamus:
      'Krznen sam, imam uši i uopšte nisam dinosaurus! Mala sam životinja i krao sam jaja dinosaurusa. Krijem se u šumama i borovima.',
    koolasuchus:
      'Ja sam ogroman vodozemac, kao daždevnjak dug kao čamac. Volim hladnu vodu — traži me u snegu, daleko od kuće.',
    beelzebufo:
      'Kre-kre! Ja sam žaba velika kao lopta i mogla bih da pojedem čak i bebu dinosaurusa. Živim u džungli i močvarama.',
    estesia: 'Ja sam gušter sa otrovnim ugrizom i brzo trčim po vrelom pesku. Traži me u pustinji.',
    tyrannotitan: 'Nema me ni u jednoj šumi. Vođa krivolovaca me krije u kuli Mračnog grada!',
    amargasaurus:
      'Niz moj vrat idu dva reda visokih bodlji, kao češalj. Hodam po vrelom pesku i livadama, daleko od kuće.',
    kentrosaurus:
      'Imam ploče na leđima kao stegosaurus, a na ramenima i repu oštre bodlje. Traži me u šumama i džunglama.',
    nigersaurus:
      'Usta su mi široka i ravna kao usisivač, a u njima stotine malih zuba. Žvaćem meke biljke kraj jezera i na ivici pustinje.',
    utahraptor:
      'Ja sam najveći raptor, dugačak kao auto, sa kandžom kao srp na svakoj nozi. Lovim među borovima i stenama daleko od kuće.',
    ceratosaurus:
      'Imam rog na nosu i dva mala roga iznad očiju. Lovim u šumama i močvarama daleko od kuće.',
    megalosaurus:
      'Ja sam prvi dinosaurus kome su ljudi dali ime, pre dvesta godina! Lovim u šumama i na livadama daleko od kuće.',
    corythosaurus:
      'Moja kresta je okrugla kao šlem, a kad zovem, u njoj peva vazduh. Šetam po močvarama i šumama nedaleko od kuće.',
    lambeosaurus: 'Moja kresta liči na malu sekiru na glavi. Jedem lišće u šumama i kraj jezera.',
    chasmosaurus:
      'Moja kragna je ogromna, u njenoj kosti su dva „prozora“, a pocrveni kad hoću da te uplašim. Pasem na livadama i u pustinji.',
    psittacosaurus:
      'Kljun mi je kao u papagaja, a na repu imam čekinje. Mali sam i živim u šumama odmah kraj kuće.',
    hypsilophodon:
      'Mali sam i trčim brzo kao gazela. Videćeš kako jurim preko livada odmah kraj kuće.',
    yutyrannus:
      'Ja sam veliki tiranin u pahuljastom perju, pa mi sneg ne smeta. Traži me u snežnim planinama i borovima daleko od kuće.',
    suchomimus:
      'Njuška mi je duga kao u krokodila i njome hvatam ribu. Gazim po rekama džungle i močvarama daleko od kuće.',
    ouranosaurus:
      'Na leđima imam jedro kao spinosaurus, ali jedem samo biljke. Traži me u pustinji daleko od kuće.',
    sauropelta:
      'Nosim oklop kao vitez, a na vratu i ramenima imam duge bodlje. Živim među borovima i stenama.',
    euoplocephalus:
      'Oklop imam svuda, čak i na kapcima, a na repu buzdovan. Redak sam: traži me u stenama i pustinji daleko od kuće.',
    brachiosaurus:
      'Prednje noge su mi duže od zadnjih, pa stojim kao žirafa i dosežem vrhove drveća. Redak sam i živim daleko od kuće.',
    apatosaurus:
      'Težak sam, a rep mi je dug i tanak kao bič. Pasem na livadama i kraj jezera nedaleko od kuće.',
    camarasaurus:
      'Glava mi je kratka i četvrtasta, a zubi liče na kašike. Jedem borove iglice i travu nedaleko od kuće.',
    saltasaurus:
      'Dugovrat sam, ali na leđima imam koštane kvrge kao oklop. Traži me u pustinji i na livadama.',
    coelophysis:
      'Ja sam jedan od prvih dinosaurusa: tanak, lak i brz, i trčim sa svojim čoporom. Traži me u pustinji nedaleko od kuće.',
    herrerasaurus:
      'Ja sam jedan od najstarijih lovaca među dinosaurusima, iz vremena kad su se dinosaurusi tek pojavili. Lunjam po džunglama i šumama.',
    eoraptor:
      'Moje ime znači „lovac zore“: živeo sam kad su dinosaurusi tek počinjali. Mali sam kao lisica i krijem se među kamenjem nedaleko od kuće.',
    dakotaraptor:
      'Ja sam veliki raptor sa perjem na rukama i živeo sam pored tiranosaurusa. Moj čopor lovi u šumama i na livadama.',
    albertosaurus:
      'Ja sam vitkiji rođak tiranosaurusa i možda lovim zajedno sa porodicom. Traži me u borovima daleko od kuće.',
    daspletosaurus:
      'Moje ime znači „strašni gušter“ i ja sam bliski rođak tiranosaurusa. Lovim među stenama i na livadama daleko od kuće.',
    tarbosaurus:
      'Ja sam azijski tiranosaurus, a ruke su mi još kraće od njegovih! Redak sam i lovim u pustinji daleko od kuće.',
    majungasaurus:
      'Ja sam sa ostrva Madagaskar i na temenu imam mali rog. Lunjam po crnim zemljama kraj vulkana.',
    concavenator:
      'Na leđima, kod kukova, imam čudnu šiljatu grbu. Lovim u džunglama i šumama daleko od kuće.',
    shunosaurus:
      'Dugovrat sam, a na kraju repa imam bodljikav buzdovan. Traži me u džunglama i šumama.',
    mamenchisaurus:
      'Vrat mi je jedan od najdužih na svetu: pola mene je vrat! Redak sam i živim u džunglama daleko od kuće.',
    centrosaurus:
      'Na nosu imam jedan veliki rog i hodamo u ogromnim krdima. Nađi nas na livadama nedaleko od kuće.',
    pentaceratops:
      'Moje ime znači „petoroga glava“, a glava mi je jedna od najvećih ikada. Redak sam i pasem u pustinji daleko od kuće.',
    einiosaurus:
      'Rog na nosu mi je savijen napred i nadole, kao otvarač za flaše. Lutam po borovima, snežnim planinama i livadama.',
    minmi:
      'Mali sam i sav u oklopu, a ime mi je jedno od najkraćih među dinosaurusima. Krijem se među kamenjem nedaleko od kuće.',
    gastonia:
      'Sav sam u bodljama, kao ogroman jež. Gazim po crnoj zemlji kraj vulkana daleko od kuće.',
    tenontosaurus:
      'Rep mi je veoma dug i krut, duži od svega ostalog. Jedem lišće u šumama nedaleko od kuće.',
    muttaburrasaurus:
      'Na nosu imam veliku okruglu kvrgu, možda da bi mi glas bio glasniji. Živim u hladnim južnim krajevima i na livadama.',
    pteranodon:
      'Uopšte nemam zube, a sa glave mi unazad štrči duga kresta. Lebdim iznad jezera i stena i hvatam ribu.',
    tapejara:
      'Kresta mi je ogromna i šarena, kao jedro na glavi, a jedem voće. Letim iznad džungli i stena.',
    dsungaripterus:
      'Kljun mi je savijen nagore kao pinceta i njime vadim školjke iz mulja. Gnezdim se visoko na stenama.',
    tupandactylus:
      'Kresta mi je viša od celog tela, kao ogromna lepeza! Redak sam i letim iznad džungli daleko od kuće.',
    nyctosaurus:
      'Kresta mi se grana kao jelenski rogovi, a prste na krilima uopšte nemam. Letim iznad jezera i zadimljenih zemalja vulkana.',
    anhanguera:
      'Moj dugi kljun je pun oštrih zuba koji štrče, pa mi nijedna klizava riba ne pobegne. Pecam iznad jezera.',
    elasmosaurus:
      'Vrat mi je duži od tela i repa zajedno, i u njemu ima više kostiju nego kod žirafe. Plivam u dubokim jezerima.',
    liopleurodon:
      'Glava mi je velika, vilice snažne, a veslam sa četiri peraja. Redak sam: vrebam u dubokim jezerima daleko od kuće.',
    tylosaurus:
      'Ja sam džinovski morski gušter, a njuška mi je tvrda kao čekić. Plivam u jezerima daleko od kuće.',
    kronosaurus:
      'Samo moja glava duga je kao odrastao čovek! Veoma sam redak i krijem se u najdubljim jezerima daleko, daleko od kuće.',
    dakosaurus:
      'Ja sam krokodil koji se preselio u more: imam peraja i repno peraje kao riba. Plivam u jezerima.',
    sarcosuchus:
      'Zovu me „superkrokodil“: dugačak sam kao autobus! Redak sam i mirno ležim u močvarama daleko od kuće.',
    simosuchus:
      'Ja sam krokodil, ali imam kratak prćast nos i jedem biljke! Čeprkam po džunglama i močvarama.',
    didelphodon:
      'Mali sam i krznen, rođak oposuma, ali ujedam veoma jako. Njuškam po šumama, močvarama i kraj jezera nedaleko od kuće.',
    castorocauda:
      'Krznena sam i imam pljosnat rep kao dabar, pa odlično plivam. Traži me kraj jezera nedaleko od kuće.',
    protostega:
      'Ja sam velika morska kornjača, oklop mi je lak, pa brzo plivam. Veslam po jezerima daleko od kuće.',
    metoposaurus:
      'Pljosnat sam kao džinovski daždevnjak, a oči mi gledaju nagore sa temena. Ležim u močvarama i kraj jezera.',
    palaeosaniwa:
      'Ja sam veliki varan sa račvastim jezikom i živeo sam među dinosaurusima. Sunčam se na pesku, stenama i livadama.',
  },
  biome: {
    meadow: 'na livadama',
    forest: 'u šumama',
    pine: 'u borovima',
    rocky: 'na stenama',
    lake: 'kraj jezera',
    desert: 'u pustinji',
    swamp: 'u močvarama',
    jungle: 'u džungli',
    snow: 'u snežnim planinama',
    volcano: 'kod vulkana',
  },
  color: {
    normal: 'običan',
    gold: 'zlatni',
    white: 'beli',
    striped: 'prugasti',
    spotted: 'pegavi',
    black: 'crni',
    rainbow: 'dugin',
    crystal: 'kristalni',
    glow: 'svetleći',
  },
  item: {
    penPlants: { name: 'Tor za biljojede', about: 'dom za 3 biljojeda' },
    garden: { name: 'Leja', about: 'gaji šargarepu' },
    trough: { name: 'Pojilo', about: 'stavi ga u tor' },
    tree: { name: 'Drvo', about: 'lepota pored tora' },
    flowers: { name: 'Cvetna leja', about: 'lepota pored tora' },
    penMeat: { name: 'Tor za mesojede', about: 'čvrst dom za 3 mesojeda' },
    penPool: { name: 'Bazen', about: 'dom za 3 morska gmizavca' },
    playground: { name: 'Igralište', about: 'stavi ga u tor' },
    incubator: { name: 'Inkubator', about: 'jaja se sama izležu' },
    lantern: { name: 'Fenjer', about: 'svetli noću' },
    path: { name: 'Staza', about: 'njom hodaju posetioci' },
    kassa: { name: 'Blagajna', about: 'dolaze posetioci i plaćaju' },
    pond: { name: 'Riblje jezerce', about: 'riba — hrana za mesojede' },
    fountain: { name: 'Fontana', about: 'veoma lepo!' },
    statue: { name: 'Statua dinosaurusa', about: 'raskošno! torovi pored su još srećniji' },
    arch: {
      name: 'Dugin luk',
      about: 'raskošno! može se proći ispod; torovi pored su još srećniji',
    },
    dinoFountain: { name: 'Dino fontana', about: 'najraskošnije! kameni dinosaurus prska vodu' },
    tower: { name: 'Osmatračnica', about: 'noću tera krivolovce' },
    lab: { name: 'Laboratorija', about: 'proučavaj DNK i pravi nove vrste' },
    pump: { name: 'Pumpa za vodu', about: 'poji sve torove pored nje' },
    autoFeeder: {
      name: 'Automatska hranilica',
      about: 'sama puni hranilice torova pored nje iz tvojih zaliha',
    },
  },
  job: {
    fruit: { name: 'berač voća', about: 'skida voće sa visokog drveća: +🥕' },
    mail: { name: 'poštar', about: 'raznosi pisma stanovnicima: +🪙3' },
    eggs: { name: 'pastir', about: 'nalazi izgubljena jaja u dolini: +🥚' },
    plow: { name: 'orač', about: 'ore leje: šargarepa raste brže' },
    guard: { name: 'čuvar', about: 'čuva farmu: svim dinosaurusima je mirnije, krivolovci beže' },
    star: { name: 'zvezda farme', about: 'posetioci plaćaju više da vide takvo čudo' },
    music: { name: 'muzičar', about: 'trubi pesme: svim dinosaurusima je veselije' },
    fish: { name: 'ribar', about: 'lovi ribu za mesojede: +🍖' },
    dig: { name: 'tragač za blagom', about: 'iskopava stare novčiće: +🪙5' },
    nanny: { name: 'dadilja', about: 'brine o mladima: parovi brže nose jaja' },
  },
  person: {
    zoya: 'Baka Zoja',
    petr: 'Farmer Petar',
    masha: 'Maša',
    lev: 'Naučnik Lav',
    ivan: 'Čuvar Ivan',
    nina: 'Kuvarica Nina',
    vanya: 'Vanja',
    misha: 'Deda Miša',
  },
  shop: {
    meat: { name: 'Meso ×3', about: 'hrana za mesojede' },
    veg: { name: 'Šargarepa ×3', about: 'hrana za biljojede' },
    feast: { name: 'Veliki obrok', about: 'beba odmah odraste' },
    darts: { name: 'Strelice ×20', about: 'za pušku sa uspavljujućim strelicama' },
    pickaxe: { name: 'Pijuk', about: 'kopa rudu u rudnicima: metal za velike građevine' },
    metal: { name: 'Metal ×3', about: 'za torove, bazen i laboratoriju — svaki put malo skuplji' },
    land: {
      name: 'Još zemlje',
      about: 'farma raste za jedno polje sa svake strane — mesto za nove torove',
    },
    strongShovel: {
      name: 'Jaka lopata',
      about: 'pomera kamen jednim udarcem',
    },
    wideBrush: {
      name: 'Široka četka',
      about: 'više snage u svakom iskopavanju',
    },
  },
  puzzle: {
    dna: { name: 'Lestvica DNK', goal: 'Nađi druga svakog znaka: popuni donji lanac i proveri.' },
    slide: { name: 'Petnaestica', goal: 'Poređaj brojeve redom: 1, 2, 3…' },
    pairs: { name: 'Nađi parove', goal: 'Otvaraj po dve kartice i nađi iste.' },
    wires: {
      name: 'Popravi struju',
      goal: 'Okreći žice da struja stigne od baterije 🔋 do vrata 🚪.',
    },
    lock: { name: 'Brava sa šifrom', goal: 'Pogodi tajnu šifru od znakova iz što manje pokušaja.' },
    volcano: {
      name: 'Vulkani',
      goal: 'Pritisak menja vulkan i susede pored njega. Ugasi sve vulkane!',
    },
    riddle: {
      name: 'Zagonetka kamenja',
      goal: 'Pročitaj zagonetku i izaberi o kom dinosaurusu je reč.',
    },
    stars: {
      name: 'Zvezdani dinosaurus',
      goal: 'Pritisni zvezdu, pa sledeću duž blede linije, dok ceo dinosaurus ne zasija.',
    },
    dig: {
      name: 'Iskopavanje',
      goal: 'Iskopaj nalaze iz zemlje: četkicom kod brojeva, lopatom gde ničega nema.',
    },
    oddEgg: {
      name: 'Drugačije jaje',
      goal: 'Sva jaja su ista osim jednog. Pronađi drugačije! Tri runde.',
    },
  },
};
