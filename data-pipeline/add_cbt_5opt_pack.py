"""
Idempotent migration + ingestion script for the curated 5-option (A–E) USEPT CBT Pack:
  - Migrates `questions` CHECK constraint in database/usept_corpus.db to allow answers A–E
    while preserving 100% of existing 2,893 questions, passages, audio_tracks, and dictionary.
  - Inserts 9 verified C1 academic Reading passages (45 questions, 5 options A–E each).
  - Inserts 26 verified Structure questions (5 options A–E each; 21 clean + 5 with 1-word OCR endings restored).
  - Adds curated C1 vocabulary entries into the global dictionary.
"""

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"
SOURCE_ID = "usept_cbt_5opt"

SOURCE_META = (
    SOURCE_ID,
    "USEPT CBT 5-Option Exam Pack (Curated C1)",
    "curated/usept-cbt-5opt",
    "",
    "Educational Study Pack",
    "Reading Comprehension (9 academic passages, 45 Qs) & Structure (26 Qs) in authentic 5-option A-E CBT format",
    71,
)

# ================= 9 VERIFIED READING PASSAGES (45 QUESTIONS) =================
PASSAGES = [
    {
        "id": "RC_CBT_01",
        "title": "Scandinavian Antiquity and the Kalmar Union",
        "topic": "Sejarah Eropa",
        "difficulty": "hard",
        "paragraphs": [
            "Throughout the chronicles of European antiquity, there emerges a persistent yearning to decipher the ancestral roots of civilisation as they meandered through forested frontiers and coastal settlements. Long before the cartographers etched the contours of empires and the theologians chronicled the tenets of divine sovereignty, the northernmost reaches of the continent stood in austere isolation. There, amidst fjords and icy frontiers, thrived a culture shaped not by imperial decree, but by elemental survival and maritime daring. The tale that unfolds from this remote expanse is one marked by resilience, ingenuity, and transformation.",
            "What is now referred to as the Scandinavian region was, for centuries, a theatre of migrations, tribal consolidation, and socio-political fluidity. The earliest communities, drawn by fish-laden waters and dense woodlands, established settlements that would gradually evolve into centres of regional authority. Linguistic, cultural, and spiritual customs emerged from this crucible, each distinct yet bound by a shared reverence for nature's rhythms and the cyclical harshness of the northern climes. By the late Iron Age, these territories witnessed the genesis of intricate societal frameworks governed by chieftains and assemblies that laid the groundwork for later statehood.",
            "The maritime epoch most emblematic of Scandinavian identity was characterised by unprecedented exploration, commercial ambition, and naval innovation. Longships cleaved through the North Atlantic with unrivalled speed, allowing Norse seafarers to traverse as far west as Vinland and as far east as the Caspian Sea. While accounts of raids and territorial settlements often dominate popular imagination, equally notable were the expansive trade routes and cultural dialogues established with Byzantium, the Abbasid Caliphate, and emerging Christian kingdoms. Internally, this era also bore witness to gradual religious transformation and the embryonic structures of codified governance.",
            "By the high medieval period, the Scandinavian realms had transitioned into monarchic polities with intricate bureaucracies and ecclesiastical hierarchies. Denmark, Norway, and Sweden, though sharing linguistic and cultural threads, developed distinct national identities forged through both rivalry and alliance. The Kalmar Union of 1397 symbolised a brief but profound moment of pan-Nordic consolidation under a single crown. Although the union later dissolved, its legacy would echo in the diplomatic and cultural interweavings of the region well into the modern age. In contemplating the Scandinavian past, one encounters not a peripheral footnote of Europe, but a saga of sovereign ingenuity and enduring influence.",
        ],
        "glossary": [
            {"w": "decipher", "m": "menguraikan / memecahkan makna"},
            {"w": "sovereignty", "m": "kedaulatan"},
            {"w": "austere", "m": "keras / sederhana tanpa kemewahan"},
            {"w": "ingenuity", "m": "kecerdikan / daya cipta"},
            {"w": "crucible", "m": "kawah peleburan / tempat tempaan budaya"},
            {"w": "reverence", "m": "rasa hormat mendalam"},
            {"w": "emblematic", "m": "menjadi lambang / ciri khas"},
            {"w": "traverse", "m": "melintasi / menjelajahi"},
            {"w": "ecclesiastical", "m": "bersifat kegerejaan"},
            {"w": "consolidation", "m": "penyatuan / penggabungan"},
            {"w": "peripheral", "m": "pinggiran / kurang utama"},
        ],
    },
    {
        "id": "RC_CBT_02",
        "title": "The Maritime Enigma of the Western Atlantic",
        "topic": "Geografi & Fenomena Laut",
        "difficulty": "hard",
        "paragraphs": [
            "Throughout the annals of maritime exploration, certain oceanic corridors have acquired an aura of unease, haunting the cartographic imagination of empires and merchants alike. These nautical stretches, often dismissed by rationalists as mere sites of inclement weather or navigational error, nonetheless persist in seafaring lore as zones where the ordinary laws of physics seem to falter. Among these, a particular sector of the western Atlantic has, over the centuries, invited both scholarly curiosity and popular dread, owing to its uncanny catalogue of vanishments.",
            "Anchored between the vertices of Miami, San Juan, and a remote isle in the Bahamas, this enigmatic maritime expanse has become the subject of considerable scrutiny. Naval archives chronicle instances of vessels, both commercial and military, ceasing all communication without the faintest trace, as though spirited away by an unseen hand. Aerial patrols dispatched in search of the missing have, in some cases, met similar fates. The phenomenon has ignited fervent speculation, with explanations ranging from magnetic anomalies to subterranean gas eruptions, none of which wholly satisfy the critical faculties of the scientific community.",
            "What renders this region particularly provocative is its resistance to empirical consistency. Whereas most environmental irregularities yield to meteorological modeling or oceanographic study, this area evades such domestication. Sophisticated satellite instrumentation, radar arrays, and black-box technologies have yielded little in the way of resolution. Moreover, eyewitness accounts that survive betray no common vector: skies often reported as clear, seas deceptively calm. In these contradictions lies the compelling paradox that animates both academic conferences and speculative journals alike.",
            "As the modern world grows ever more reliant upon technological certitude, the persistence of such a maritime enigma underscores the limits of human comprehension. It challenges the conceit that every phenomenon may be charted, quantified, or subdued by reason. Scholars, therefore, remain tasked not merely with unveiling a singular cause, but with interrogating the very frameworks through which such causes are presumed. Until then, the triangle persists: unmapped in essence, if not in form.",
        ],
        "glossary": [
            {"w": "inclement", "m": "buruk / ekstrem (tentang cuaca)"},
            {"w": "falter", "m": "goyah / berhenti bekerja normal"},
            {"w": "uncanny", "m": "ganjil / misterius"},
            {"w": "scrutiny", "m": "pengamatan / pemeriksaan ketat"},
            {"w": "anomalies", "m": "kejanggalan / penyimpangan"},
            {"w": "empirical", "m": "berdasarkan bukti nyata / observasi"},
            {"w": "domestication", "m": "penjinakan / penyederhanaan ke pola terukur"},
            {"w": "certitude", "m": "keyakinan mutlak"},
            {"w": "subdued", "m": "ditaklukkan / dikendalikan"},
            {"w": "interrogating", "m": "mempertanyakan secara kritis"},
        ],
    },
    {
        "id": "RC_CBT_03",
        "title": "Bali: Sacred Dualities and Spiritual Ecology",
        "topic": "Budaya & Antropologi",
        "difficulty": "hard",
        "paragraphs": [
            "Across the variegated canopy of the world's archipelagic splendour, one landmass stands apart, not due to scale, nor dominion, but due to an ineffable symphony of topography and spirit. Long before the language of brochures and air routes etched its name into commercial consciousness, the island whispered its presence through volcanoes crowned with mist and coastlines that shimmered as if mirroring the gaze of the divine. It is here, amidst such primal splendour, that one encounters not a destination, but a living manuscript of sacred design, where tectonic force and divine intention appear indistinguishable.",
            "Far beyond the grasp of superficial admiration, the true allure of this island lies embedded in its sacred dualities. The terrain, while seductive in its terraced elegance and coral-fringed repose, is merely the prelude to a deeper aesthetic: one rooted in metaphysical geometry and ceremonial cadence. From the scent of frangipani woven into morning offerings to the hypnotic symmetry of temple gates aligned with celestial axis, Bali embodies a cultural grammar in which every spatial arrangement is an act of devotion. The land is not occupied; it is venerated. Daily life unfolds as ritual, uncoerced yet consistent, as though the populace breathes in synchrony with ancestral breath.",
            "Intriguingly, this spiritual ecology does not retreat in the face of modernity. Rather, it sublimes it. The incursion of tourism and technology is not met with resistance nor passive submission, but with an absorptive grace that recontextualises the foreign into the familiar. Digital nomads share space with priests; surfboards rest beside gamelan instruments. The airport may welcome a thousand tongues, yet the banyan tree still receives its offerings. Such is the genius loci of Bali: the ability to remain unshaken in essence while accommodating the ephemeral. The sacred and the profane coexist, not in conflict, but in choreography.",
            "Hence, to engage with Bali merely as a leisure enclave is to misunderstand its proposition. It is a theatre of the sublime where art, agriculture, and architecture intertwine with cosmology. Every carved lintel and murmured mantra composes a lexicon of belonging, a language of the land legible only to those who look with reverence. For scholars of civilisation, artists in search of muse, or pilgrims of the ineffable, the island offers not answers, but invitations. It does not dazzle the eye; it dignifies the soul.",
        ],
        "glossary": [
            {"w": "variegated", "m": "beragam warna atau corak"},
            {"w": "ineffable", "m": "tak terlukiskan dengan kata-kata"},
            {"w": "prelude", "m": "pembuka / pengantar awal"},
            {"w": "cadence", "m": "irama / ritme teratur"},
            {"w": "venerated", "m": "dihormati secara sakral"},
            {"w": "incursion", "m": "masuknya pengaruh luar secara deras"},
            {"w": "ephemeral", "m": "sementara / cepat berlalu"},
            {"w": "profane", "m": "duniawi / non-sakral"},
            {"w": "enclave", "m": "kawasan khusus / kantong wilayah"},
            {"w": "legible", "m": "dapat dibaca / dipahami"},
        ],
    },
    {
        "id": "RC_CBT_04",
        "title": "Varanus komodoensis and the Paradox of the Sublime",
        "topic": "Biologi & Konservasi",
        "difficulty": "hard",
        "paragraphs": [
            "For centuries, the Southeast Asian archipelago has remained a mosaic of enigmas, where myth, topography, and biology intersect in ways scarcely replicated elsewhere. From the rumbling tectonic seams beneath its isles to the canopies teeming with iridescent avifauna, the region presents an uninterrupted theatre of natural marvels. Indigenous lore speaks in riddles and metaphors, often imbuing the terrain with sentience, as if mountains themselves whispered ancient truths to the fishermen below. Such narrative continuity between mythos and environment lends itself to a fascination that transcends mere scientific curiosity.",
            "Among the less charted eastern islets, certain territories have long resisted modern homogenisation, both culturally and ecologically. While traders mapped out spice routes and colonial cartographers redrew political contours, some zones remained biologically aloof, guarded by treacherous tides and unyielding topographies. Scholars of biogeography have often pointed to Wallace's Line as a threshold not just of fauna, but of evolutionary divergence itself. Within such liminal domains, one encounters a biological holdover from a deeper, almost pre-human antiquity.",
            "It is in this precariously balanced theatre that the giant monitor lizard popularly, yet inaccurately, branded a dragon has achieved both notoriety and reverence. Its sinewed physique, barbed tongue, and serrated jaw structure evoke imagery more akin to folklore than to zoology. Yet, this terrestrial predator, Varanus komodoensis, exists not as a relic of fantasy but as a contemporary apex organism, commanding its niche with biological authority. In spite of its limited geographical range, it has acquired international infamy as one of nature's most imposing carnivores.",
            "Current conservation efforts oscillate between preservation and public intrigue. On the one hand, the lizard is enshrined within protected biospheres, its populations subject to rigorous monitoring and genetic indexing. On the other, its emblematic presence has attracted waves of ecotourism, raising philosophical questions about commodifying rarity. Whether viewed as evolutionary marvel, ecological keystone, or symbol of national patrimony, the Komodo continues to embody the paradox of the sublime: it is at once a creature of scientific dissection and an artefact of human awe.",
        ],
        "glossary": [
            {"w": "imbuing", "m": "mengisi / menanamkan kesan"},
            {"w": "sentience", "m": "kesadaran / kemampuan merasa"},
            {"w": "homogenisation", "m": "penyeragaman"},
            {"w": "aloof", "m": "terpisah / tak tersentuh"},
            {"w": "divergence", "m": "percabangan / perbedaan arah evolusi"},
            {"w": "liminal", "m": "berada di ambang / perbatasan"},
            {"w": "precariously", "m": "secara genting / rapuh"},
            {"w": "oscillate", "m": "berayun bolak-balik di antara dua kutub"},
            {"w": "commodifying", "m": "menjadikan barang dagangan"},
            {"w": "patrimony", "m": "warisan leluhur / kekayaan bangsa"},
        ],
    },
    {
        "id": "RC_CBT_05",
        "title": "The Salmon's Physiological Pilgrimage",
        "topic": "Ekologi Perairan",
        "difficulty": "hard",
        "paragraphs": [
            "The confluence of freshwater and oceanic realms has long presented an ecological threshold where terrestrial logic falters and aquatic instinct prevails. In such estuarine domains, the laws of adaptation take on baroque complexity, compelling biologists to reimagine evolutionary imperatives as cyclical rather than linear. These transitional waters, neither wholly river nor entirely sea, have nurtured a variety of species whose very existence hinges upon a capacity for transformation. It is within this liminal context that certain life forms display migratory behaviours so elaborate they defy conventional frameworks of survival and reproduction.",
            "Among these enigmatic navigators, a select group of anadromous fish undertakes an astonishing physiological pilgrimage from the saline vastness of the ocean back to the precise freshwater streams of their birth. This phenomenon, at once chemical, magnetic, and perhaps even mnemonic, has baffled marine scholars for decades. The journey is neither aimless nor opportunistic; rather, it is driven by a biochemical allegiance to origin, encoded in strands of instinct that remain impervious to environmental distraction. The fish do not wander; they return, with a tenacity that belies the obstacles of current, predator, and terrain.",
            "It is within this biological theatre that the salmon, a genus of enduring fascination, has secured its symbolic and scientific prominence. Renowned for its unwavering traversal across hydrological boundaries, the salmon exemplifies a choreography of endurance and precision. As it ascends frigid torrents and navigates through crystalline cataracts, it activates a suite of morphological changes (gill adjustments, osmoregulatory shifts, and the transformation of bodily pigmentation) that render it one of the most metabolically versatile vertebrates known to science. The journey culminates in a terminal act of reproduction, often described less as spawning than as a final rite of generational sacrifice.",
            "Efforts to preserve these aquatic odysseys have led to interdisciplinary campaigns involving ecologists, hydrologists, and Indigenous knowledge holders, each bringing distinct epistemologies to the fore. While hatchery interventions, dam regulations, and climate models proliferate in the discourse, the core question remains as philosophical as it is ecological: how does one safeguard a ritual as ancient as the riverbed itself? The salmon, no longer merely a nutritional resource, emerges as a vessel of ecological memory (a carrier of time, tide, and testament) whose loss would signify more than the erosion of a species. It would mark the silencing of a rhythm older than language.",
        ],
        "glossary": [
            {"w": "confluence", "m": "pertemuan dua aliran / wilayah"},
            {"w": "estuarine", "m": "bersifat muara (pertemuan sungai & laut)"},
            {"w": "anadromous", "m": "bermigrasi dari laut ke sungai untuk bertelur"},
            {"w": "mnemonic", "m": "berkaitan dengan ingatan"},
            {"w": "allegiance", "m": "kesetiaan / keterikatan kuat"},
            {"w": "impervious", "m": "kebal / tidak terpengaruh"},
            {"w": "tenacity", "m": "kegigihan"},
            {"w": "morphological", "m": "berkaitan dengan bentuk struktur tubuh"},
            {"w": "rite", "m": "upacara / ritus sakral"},
            {"w": "epistemologies", "m": "cara pandang / sistem pengetahuan"},
        ],
    },
    {
        "id": "RC_CBT_06",
        "title": "Indonesian Teak and Timbered Legacies",
        "topic": "Kehutanan & Budaya",
        "difficulty": "hard",
        "paragraphs": [
            "Throughout human civilisation, materials drawn from the natural world have not merely served functional ends, but have embodied cultural signifiers, economic hierarchies, and philosophical tenets. From the obsidian blades of Neolithic ritual to the marble sanctuaries of antiquity, matter has always mirrored meaning. The interplay between environment and artistry often reveals not just the limitations of the available medium, but the aspirations of a society reaching beyond subsistence. It is through such lenses that one must consider the timbered legacies embedded within tropical geographies.",
            "Among the botanical inheritances of the Southeast Asian archipelago, there exists a species whose arboreal presence has spanned centuries, its stature both literal and metaphorical. It has provided canopy and commerce, shade and sovereignty. The forests that nourish it are seldom accidental in composition; rather, they represent curated biomes, influenced by ancestral forestry and colonial exploitation alike. Through cycles of planting, cutting, and regeneration, the wood has been elevated from utility to artefact, from structure to symbol.",
            "The species in question, Tectona grandis, more widely revered under its vernacular title as Indonesian teak, has achieved an almost mythopoeic status in both domestic and international contexts. Its grain, imbued with oils and silicates, resists decay with uncommon vigour, rendering it prized among shipbuilders, sculptors, and sovereign courts. The wood exudes a golden-brown patina which matures over time, offering not only physical longevity but aesthetic profundity. Its felled form is as much a monument to patience as it is to craftsmanship, for its worth accrues over decades rather than seasons.",
            "Today, the conservation and commercialisation of Indonesian teak raise a host of interlaced dilemmas—ethical, ecological, and economic. While sustainable forestry practices have gained institutional momentum, questions persist regarding ownership, indigenous rights, and ecological equity. The very forests that cradle these ancient trunks now face pressures of geopolitics and global trade. To safeguard this arboreal treasure is to contend not solely with matters of silviculture, but with the narratives of identity, memory, and enduring craftsmanship rooted deep within the Indonesian soil.",
        ],
        "glossary": [
            {"w": "tenets", "m": "prinsip / ajaran dasar"},
            {"w": "subsistence", "m": "sekadar bertahan hidup"},
            {"w": "arboreal", "m": "berkaitan dengan pepohonan"},
            {"w": "curated", "m": "dipilih dan dirawat secara sengaja"},
            {"w": "vernacular", "m": "sebutan / bahasa lokal sehari-hari"},
            {"w": "decay", "m": "pelapukan / pembusukan"},
            {"w": "patina", "m": "kilau permukaan yang menua indah"},
            {"w": "accrues", "m": "bertambah / terakumulasi seiring waktu"},
            {"w": "silviculture", "m": "ilmu budidaya dan pengelolaan hutan"},
            {"w": "equity", "m": "keadilan / pemerataan"},
        ],
    },
    {
        "id": "RC_CBT_07",
        "title": "Indonesian Rubber Latex and Global Commodity Pricing",
        "topic": "Ekonomi & Agrikultur",
        "difficulty": "hard",
        "paragraphs": [
            "Throughout the annals of economic history, the valuation of raw commodities has oscillated in tandem with tides of empire, war, and invention. As global markets evolved from barter-based exchanges to algorithmic trading floors, the fate of seemingly peripheral goods has often swayed the fortunes of entire regions. In this unfolding theatre, certain botanical substances, though humble in appearance, have played disproportionate roles in shaping geopolitical alignments and industrial revolutions alike.",
            "The tropics, lush with biodiversity yet historically ensnared by extraction, have served as both supplier and sufferer in this paradigm. Within their forested interiors, countless cultivars have been tapped, harvested, and monetised under the gaze of colonial and postcolonial capital. Whether in the form of resin, bark, or latex, such materials have traversed oceans to fuel mechanical appetites far removed from their arboreal origins. The rhythms of rural harvesters, dictated by weather and yield, stand in stark contrast to the volatility of commodity exchanges in distant metropolises.",
            "It is within this complex nexus that the pricing of Indonesia's rubber latex has emerged as a focal point of enduring concern. Subject to the vagaries of global demand, speculative investment, and logistical disruption, the market value of this agricultural sap fluctuates in ways that often defy the logic of labour and land. The smallholder, tethered to the pulse of the earth, frequently finds himself alienated from the abstract valuations that govern his livelihood. Despite the centrality of rubber to multiple manufacturing sectors, its primary producers remain enmeshed in cycles of uncertainty.",
            "Contemporary discourse surrounding this issue now straddles domains as diverse as agronomy, finance, and ethics. Scholars interrogate the fairness of prevailing pricing mechanisms, while policy-makers debate interventions that balance macroeconomic stability with microeconomic justice. At its core, the debate over Indonesian rubber latex pricing reveals more than a matter of market calibration. It unearths tensions between production and perception, between extractive economics and environmental stewardship, and between the voice of the farmer and the silence of the spreadsheet.",
        ],
        "glossary": [
            {"w": "in tandem", "m": "beriringan / berjalan bersamaan"},
            {"w": "ensnared", "m": "terjerat / terperangkap"},
            {"w": "volatility", "m": "ketidakstabilan / naik-turun tajam"},
            {"w": "vagaries", "m": "perubahan tak terduga"},
            {"w": "smallholder", "m": "petani skala kecil / pekebun rakyat"},
            {"w": "alienated", "m": "terasing / terpisah"},
            {"w": "enmeshed", "m": "terbelit / terjebak dalam suatu sistem"},
            {"w": "straddles", "m": "merentang melintasi beberapa bidang"},
            {"w": "calibration", "m": "penyesuaian / penyelarasan"},
            {"w": "stewardship", "m": "penjagaan / pengelolaan bertanggung jawab"},
        ],
    },
    {
        "id": "RC_CBT_08",
        "title": "Singapore: Architectural Precision and Civic Intentionality",
        "topic": "Geopolitik & Pembangunan",
        "difficulty": "hard",
        "paragraphs": [
            "In the intricate lattice of maritime trade and imperial cartography, certain nodal points have emerged as disproportionately influential despite their modest geographical scale. These junctures, often situated at the confluence of sea lanes and colonial ambition, became repositories of both strategic value and cultural entanglement. Their histories, though compact in duration, have unfolded with remarkable density, shaped by an alchemy of migration, commerce, and statecraft. In such arenas, the notion of size is rendered irrelevant by the magnitude of consequence.",
            "Amid these historical convergences, one particular island territory has cultivated a global identity that defies the expectations set by its physical boundaries. Once a neglected outpost along the Straits, it reconstituted itself into a nucleus of regional power through a fusion of infrastructural vision, administrative discipline, and geopolitical agility. Its rise was not predicated upon mineral wealth or agrarian abundance, but upon an almost architectural precision in governance and planning. As regional currents shifted, it adapted with unusual velocity, avoiding ideological extremes while embracing pragmatic modernism.",
            "This island-state, now internationally recognised as Singapore, has become a paradigmatic study in developmental strategy. Its urban symmetry, economic resilience, and diplomatic clarity have positioned it as both a gateway and a guardian within the broader Southeast Asian context. By cultivating financial credibility, investing deeply in human capital, and maintaining regulatory integrity, Singapore has emerged as a rare exemplar of postcolonial ascendancy achieved through civic intentionality rather than historical accident.",
            "Yet beneath the gleam of skyscrapers and calibrated efficiencies lies a more intricate national psychology. The state's pursuit of order has invited both admiration and unease, particularly in discourses surrounding liberty, identity, and surveillance. As Singapore continues to negotiate its position in an increasingly multipolar world, it must balance the gravitational pull of global capital with the subtler demands of cultural plurality and civil voice. The challenge ahead is not one of construction, but of composition, of harmonising ambition with reflection, and success with soul.",
        ],
        "glossary": [
            {"w": "lattice", "m": "jaringan / kisi-kisi yang saling terhubung"},
            {"w": "junctures", "m": "titik temu / persimpangan strategis"},
            {"w": "statecraft", "m": "seni tata kelola pemerintahan"},
            {"w": "predicated upon", "m": "didasarkan pada"},
            {"w": "pragmatic", "m": "praktis dan realistis"},
            {"w": "paradigmatic", "m": "menjadi contoh acuan / model ideal"},
            {"w": "ascendancy", "m": "kebangkitan / posisi unggul"},
            {"w": "surveillance", "m": "pengawasan ketat"},
            {"w": "plurality", "m": "keberagaman"},
            {"w": "harmonising", "m": "menyelaraskan"},
        ],
    },
    {
        "id": "RC_CBT_09",
        "title": "Staple Foods as Collective Autobiography",
        "topic": "Antropologi Pangan",
        "difficulty": "hard",
        "paragraphs": [
            "From the earliest chronicles of human civilisation, the nexus between geography and sustenance has shaped both the rhythm of daily life and the trajectory of empires. From the floodplains of antiquity to the highlands of isolated communities, modes of subsistence have always borne the imprint of ecological constraint and cultural adaptation. Civilisations have not merely responded to their environments; they have negotiated with them, extracting what could be grown, processed, and ritualised into meaning. In these negotiations, the terrain was not passive; it instructed, permitted, and at times resisted.",
            "As societies expanded, fractured, and reconstituted across generations, so too did their culinary codes evolve, reflecting exigencies of trade, climate, and belief. What one community reveres as sacred, another may treat as profane. Yet underlying this multiplicity lies a unifying thread: the reliance on one or more primary sources of caloric intake that serve as the dietary cornerstone of a people. These foundational provisions, though varied in form and flavour, sustain much more than the body; they affirm identity, transmit memory, and often anchor ritual.",
            "Across continents, these dietary keystones emerge in forms as diverse as the cultures they nourish. In East and Southeast Asia, polished grains such as rice form both the literal and symbolic centre of the meal. In Andean regions, maize and tubers command botanical reverence, while vast stretches of Europe have long leaned on wheat and barley as agricultural bedrock. The African Sahel turns to sorghum and millet, while in parts of the Arctic, animal fats eclipse vegetation in nutritional primacy. The typology of staples thus reflects an intricate dialogue between necessity and ingenuity.",
            "To examine staple foods is therefore to engage with a form of collective autobiography. Each crop is more than an agricultural product; it is a linguistic vessel, a political relic, a sacred remnant. The cultivation of staples marks the boundary between hunger and security, between season and ceremony. As globalised food systems expand and diversify, the question that looms is not merely what we consume, but what stories our staples continue to tell, and whether, in the churn of modern abundance, we still know how to listen.",
        ],
        "glossary": [
            {"w": "sustenance", "m": "bahan pangan / penghidupan"},
            {"w": "trajectory", "m": "lintasan / arah perkembangan"},
            {"w": "exigencies", "m": "tuntutan / kebutuhan mendesak"},
            {"w": "cornerstone", "m": "batu penjuru / fondasi utama"},
            {"w": "provisions", "m": "persediaan pangan"},
            {"w": "keystones", "m": "unsur pokok penopang"},
            {"w": "bedrock", "m": "landasan utama"},
            {"w": "eclipse", "m": "mengungguli / mengalahkan peran"},
            {"w": "remnant", "m": "sisa peninggalan berharga"},
            {"w": "elegiac", "m": "bernada haru / merenungi kehilangan"},
        ],
    },
]

READING_QUESTIONS = [
    # ---------- Passage 1: Scandinavian Antiquity ----------
    {
        "id": "Q_CBT_R01_1",
        "passage_id": "RC_CBT_01",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In the second paragraph, the word "crucible" is closest in meaning to:',
        "options": {
            "A": "A purifying furnace",
            "B": "A military garrison",
            "C": "A sacred doctrine",
            "D": "A foundational blueprint",
            "E": "A ceremonial edict",
        },
        "answer": "A",
        "translation": 'Pada paragraf kedua, kata "crucible" paling dekat maknanya dengan:',
        "quick_note": 'Secara harfiah, "crucible" adalah tungku peleburan/pemurnian logam (A purifying furnace). Dalam konteks teks, istilah ini dipakai sebagai metafora tempat bertemunya berbagai migrasi dan kebiasaan yang melebur membentuk budaya Skandinavia.',
        "vocab": [{"w": "crucible", "m": "tungku peleburan / kawah tempaan"}, {"w": "garrison", "m": "markas pasukan militer"}],
    },
    {
        "id": "Q_CBT_R01_2",
        "passage_id": "RC_CBT_01",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "What can be inferred about the author's view of Scandinavian maritime ventures from the third paragraph?",
        "options": {
            "A": "Their significance lies solely in their geographic reach",
            "B": "They were primarily a violent response to foreign oppression",
            "C": "They contributed more to economic than cultural development",
            "D": "They were driven by a desire to convert other regions to Christianity",
            "E": "They were sophisticated undertakings with multifaceted outcomes",
        },
        "answer": "E",
        "translation": "Apa yang dapat disimpulkan tentang pandangan penulis terhadap ekspedisi maritim Skandinavia dari paragraf ketiga?",
        "quick_note": 'Paragraf 3 menegaskan ekspedisi maritim Skandinavia bukan sekadar penjarahan, melainkan juga inovasi kapal, jalur perdagangan luas, dialog budaya (Bizantium & Abbasiyah), perubahan agama, hingga cikal bakal hukum—artinya usaha canggih dengan dampak multi-aspek (E).',
        "vocab": [{"w": "undertakings", "m": "usaha / ekspedisi besar"}, {"w": "multifaceted", "m": "beragam sisi / multi-aspek"}],
    },
    {
        "id": "Q_CBT_R01_3",
        "passage_id": "RC_CBT_01",
        "pattern_tag": "Detail Tersurat (Stated Detail)",
        "prompt": "In the last paragraph, why does the author mention the Kalmar Union of 1397?",
        "options": {
            "A": "To explain the decline of regional maritime dominance",
            "B": "To illustrate the religious authority of the Scandinavian Church",
            "C": "To provide an example of brief political unity in the region",
            "D": "To highlight the economic dependency between Nordic states",
            "E": "To show the imposition of foreign rule over Scandinavia",
        },
        "answer": "C",
        "translation": "Pada paragraf terakhir, mengapa penulis menyebut Persatuan Kalmar (Kalmar Union) tahun 1397?",
        "quick_note": 'Teks menyebut langsung: "The Kalmar Union of 1397 symbolised a brief but profound moment of pan-Nordic consolidation under a single crown." Artinya penulis memberi contoh persatuan politik singkat di kawasan Nordik (C).',
        "vocab": [{"w": "consolidation", "m": "penyatuan"}, {"w": "imposition", "m": "pemaksaan"}],
    },
    {
        "id": "Q_CBT_R01_4",
        "passage_id": "RC_CBT_01",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In the first paragraph, the word "there" in the sentence "There, amidst fjords and icy frontiers, thrived a culture..." most likely refers to:',
        "options": {
            "A": "The entirety of ancient civilisation",
            "B": "The northernmost reaches of the continent",
            "C": "The empires etched by cartographers",
            "D": "Europe as a whole",
            "E": "The frontiers and settlements",
        },
        "answer": "B",
        "translation": 'Pada paragraf pertama, kata "there" dalam kalimat "There, amidst fjords and icy frontiers, thrived a culture..." paling mungkin merujuk pada:',
        "quick_note": 'Lihat subjek tepat di kalimat sebelumnya: "...the northernmost reaches of the continent stood in austere isolation. There, amidst fjords..." Jadi "There" langsung menunjuk ke wilayah paling utara benua Eropa tersebut (B).',
        "vocab": [{"w": "northernmost", "m": "paling utara"}, {"w": "reaches", "m": "wilayah / bentangan"}],
    },
    {
        "id": "Q_CBT_R01_5",
        "passage_id": "RC_CBT_01",
        "pattern_tag": "Detail Tersurat (Stated Detail)",
        "prompt": "Based on the second paragraph, which of the following best describes the relationship among the early Scandinavian communities as portrayed by the author?",
        "options": {
            "A": "Uniform in structure and governed under a centralised empire",
            "B": "Subjugated by external forces from the Roman Empire",
            "C": "Primitive and devoid of coherent societal organisation",
            "D": "Distinct yet united by environmental and cultural parallels",
            "E": "Isolated and unrelated to neighbouring cultures",
        },
        "answer": "D",
        "translation": "Berdasarkan paragraf kedua, manakah yang paling tepat menggambarkan hubungan antar komunitas awal Skandinavia?",
        "quick_note": 'Paragraf 2 menyatakan "each distinct yet bound by a shared reverence for nature\'s rhythms and the cyclical harshness of the northern climes"—masing-masing berbeda namun dipersatukan oleh kesamaan lingkungan dan budaya (D).',
        "vocab": [{"w": "distinct", "m": "berbeda / khas"}, {"w": "subjugated", "m": "ditaklukkan"}],
    },
    # ---------- Passage 2: Western Atlantic / Bermuda Triangle ----------
    {
        "id": "Q_CBT_R02_1",
        "passage_id": "RC_CBT_02",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "In paragraph 3, what can be inferred about the author's perspective on technological explanations for the disappearances?",
        "options": {
            "A": "They are entirely sufficient and should be accepted without reservation.",
            "B": "They are inconclusive and fail to account for the inconsistencies.",
            "C": "They are intentionally misleading and politically motivated.",
            "D": "They are rooted in ancient myth rather than modern science.",
            "E": "They have already solved the enigma comprehensively.",
        },
        "answer": "B",
        "translation": "Pada paragraf 3, apa yang bisa disimpulkan mengenai sudut pandang penulis terhadap penjelasan berbasis teknologi atas hilangnya kapal/pesawat?",
        "quick_note": 'Paragraf 3 menulis bahwa satelit, radar, dan kotak hitam "have yielded little in the way of resolution" serta gagal menjelaskan kontradiksi kesaksian—jadi sifatnya belum konklusif (B).',
        "vocab": [{"w": "inconclusive", "m": "belum tuntas / belum meyakinkan"}, {"w": "resolution", "m": "pemecahan / jawaban pasti"}],
    },
    {
        "id": "Q_CBT_R02_2",
        "passage_id": "RC_CBT_02",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'In paragraph 4, why does the author describe the triangle as "unmapped in essence, if not in form"?',
        "options": {
            "A": "No expedition has ever succeeded in crossing it.",
            "B": "It lacks any physical manifestation on modern maps.",
            "C": "Its geographical coordinates remain disputed.",
            "D": "The surrounding political waters are in constant territorial dispute.",
            "E": "Its scientific underpinnings remain unresolved despite known boundaries.",
        },
        "answer": "E",
        "translation": 'Pada paragraf 4, mengapa penulis menggambarkan segitiga tersebut sebagai "tidak terpetakan secara esensi, meski terpetakan secara bentuk"?',
        "quick_note": 'Secara bentuk/koordinat wilayahnya sudah diketahui di peta ("if not in form"), tetapi dasar ilmiah penyebab fenomena di dalamnya tetap belum terpecahkan ("unmapped in essence") → E.',
        "vocab": [{"w": "underpinnings", "m": "dasar / landasan ilmiah"}, {"w": "boundaries", "m": "batas wilayah"}],
    },
    {
        "id": "Q_CBT_R02_3",
        "passage_id": "RC_CBT_02",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In the third paragraph, which of the following best defines the word "domestication"?',
        "options": {
            "A": "Simplification into predictable, controllable patterns",
            "B": "Conversion into property under international law",
            "C": "Incorporation into national territorial claims",
            "D": "Colonisation by western navies",
            "E": "Translation into local languages",
        },
        "answer": "A",
        "translation": 'Pada paragraf ketiga, manakah yang paling tepat mendefinisikan kata "domestication"?',
        "quick_note": 'Kalimat sebelumnya menyebut fenomena alam biasa tunduk pada pemodelan meteorologi dan oseanografi, lalu "this area evades such domestication"—artinya wilayah ini menolak disederhanakan menjadi pola yang bisa diprediksi dan dikendalikan (A).',
        "vocab": [{"w": "evades", "m": "menghindar dari / lolos dari"}, {"w": "domestication", "m": "penjinakan / pengendalian pola"}],
    },
    {
        "id": "Q_CBT_R02_4",
        "passage_id": "RC_CBT_02",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In the sentence "These nautical stretches, often dismissed by rationalists as mere sites of inclement weather or navigational error, nonetheless persist in seafaring lore...", what does the pronoun "These" refer to?',
        "options": {
            "A": "Scholarly journals on meteorology",
            "B": "Oceanographic instruments",
            "C": "Maritime exploration routes with fearful reputations",
            "D": "Cartographic imaginations",
            "E": "Ancient naval empires",
        },
        "answer": "C",
        "translation": 'Dalam kalimat "These nautical stretches...", kata ganti "These" merujuk pada:',
        "quick_note": 'Kalimat pertama tepat sebelumnya menyebut "certain oceanic corridors [that] have acquired an aura of unease"—jalur pelayaran laut yang punya reputasi mencekam (C).',
        "vocab": [{"w": "nautical stretches", "m": "bentangan jalur laut"}, {"w": "unease", "m": "rasa gelisah / takut"}],
    },
    {
        "id": "Q_CBT_R02_5",
        "passage_id": "RC_CBT_02",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, the phrase "spirited away by an unseen hand" most nearly means:',
        "options": {
            "A": "documented thoroughly for forensic analysis",
            "B": "guided into safe harbour by natural currents",
            "C": "vanished mysteriously without human explanation",
            "D": "evacuated under strict naval protocol",
            "E": "apprehended through diplomatic interception",
        },
        "answer": "C",
        "translation": 'Pada paragraf 2, frasa "spirited away by an unseen hand" paling dekat artinya dengan:',
        "quick_note": 'Frasa ini menjelaskan kapal yang "ceasing all communication without the faintest trace"—hilang secara misterius seolah dibawa tangan tak terlihat tanpa penjelasan logis (C).',
        "vocab": [{"w": "spirited away", "m": "lenyap dibawa pergi secara misterius"}, {"w": "apprehended", "m": "ditangkap"}],
    },
    # ---------- Passage 3: Bali ----------
    {
        "id": "Q_CBT_R03_1",
        "passage_id": "RC_CBT_03",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, what is the closest meaning of the phrase "metaphysical geometry"?',
        "options": {
            "A": "The spiritual significance assigned to spatial arrangements",
            "B": "The cosmic patterns of planetary motion",
            "C": "The mathematical proportions found in sacred spaces",
            "D": "The angular layout of modern city streets",
            "E": "The ritualistic repetition in poetic recitation",
        },
        "answer": "A",
        "translation": 'Pada paragraf 2, apa makna terdekat dari frasa "metaphysical geometry"?',
        "quick_note": 'Kalimat penjelasnya langsung berbunyi "every spatial arrangement is an act of devotion" dan gerbang pura sejajar sumbu langit—fokusnya pada makna spiritual di balik tata ruang (A), bukan hitungan matematika murni (C).',
        "vocab": [{"w": "spatial arrangements", "m": "penataan ruang"}, {"w": "devotion", "m": "pengabdian / bakti spiritual"}],
    },
    {
        "id": "Q_CBT_R03_2",
        "passage_id": "RC_CBT_03",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "In the third paragraph, what can be inferred about the author's view of how Bali handles external influences?",
        "options": {
            "A": "It commercialises its traditions to attract foreigners.",
            "B": "It transforms external elements to suit its internal harmony.",
            "C": "It isolates itself completely from global engagement.",
            "D": "It aggressively resists all forms of modern incursion.",
            "E": "It replicates Western models to remain competitive.",
        },
        "answer": "B",
        "translation": "Pada paragraf ketiga, apa yang dapat disimpulkan tentang pandangan penulis terhadap cara Bali menghadapi pengaruh luar?",
        "quick_note": 'Paragraf 3 menyebut Bali tidak menolak dan tidak tunduk pasif, melainkan punya "absorptive grace that recontextualises the foreign into the familiar"—mengolah unsur luar agar selaras dengan harmoni lokalnya (B).',
        "vocab": [{"w": "recontextualises", "m": "menempatkan ulang dalam konteks lokal"}, {"w": "absorptive", "m": "mampu menyerap dan menyatukan"}],
    },
    {
        "id": "Q_CBT_R03_3",
        "passage_id": "RC_CBT_03",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'In the last paragraph, why does the author claim "the island offers not answers, but invitations"?',
        "options": {
            "A": "Because scholarly research there remains underdeveloped",
            "B": "Because its truths must be interpreted rather than consumed",
            "C": "Because the island is primarily a centre for tourism, not study",
            "D": "Because it challenges visitors to decode its hidden trails",
            "E": "Because local guides prefer not to explain sacred customs",
        },
        "answer": "B",
        "translation": 'Pada paragraf terakhir, mengapa penulis menyebut "pulau ini tidak menawarkan jawaban, melainkan undangan"?',
        "quick_note": 'Penulis menegaskan Bali bukan tempat wisata instan untuk dikonsumsi, melainkan "bahasa tanah yang hanya terbaca oleh mereka yang memandang dengan hormat"—kebenarannya perlu dimaknai/ditafsirkan, bukan sekadar dikonsumsi (B).',
        "vocab": [{"w": "interpreted", "m": "ditafsirkan / dimaknai"}, {"w": "consumed", "m": "dikonsumsi begitu saja"}],
    },
    {
        "id": "Q_CBT_R03_4",
        "passage_id": "RC_CBT_03",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'From the first paragraph, in the sentence "It is here, amidst such primal splendour, that one encounters not a destination, but a living manuscript of sacred design...", what does the pronoun "It" most precisely refer to?',
        "options": {
            "A": "The field of geographical studies",
            "B": "The divine entity that shaped nature",
            "C": "The unnamed yet distinct island described in the passage",
            "D": "The entire Indonesian archipelago",
            "E": "The phenomenon of tectonic movement",
        },
        "answer": "C",
        "translation": 'Pada paragraf pertama, dalam kalimat "It is here, amidst such primal splendour...", kata "It" merujuk paling tepat pada:',
        "quick_note": 'Di paragraf 1, nama "Bali" memang sengaja belum disebut (baru disebut di paragraf 2) dan dirujuk sebagai "one landmass / the island". Kalimat "It is here..." menyoroti pulau khas yang belum disebutkan namanya tersebut (C).',
        "vocab": [{"w": "primal splendour", "m": "kemegahan purba / alami"}, {"w": "landmass", "m": "daratan / pulau"}],
    },
    {
        "id": "Q_CBT_R03_5",
        "passage_id": "RC_CBT_03",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In the third paragraph, what does the phrase "the sacred and the profane coexist, not in conflict, but in choreography" most likely suggest?',
        "options": {
            "A": "The island's traditions are incompatible with modern life",
            "B": "Religious and secular activities must be separated rigidly",
            "C": "Tourist activity disrupts temple ceremonies frequently",
            "D": "Diverse elements are balanced artfully and purposefully",
            "E": "There is confusion about which values should be preserved",
        },
        "answer": "D",
        "translation": 'Pada paragraf ketiga, apa maksud frasa "yang sakral dan yang duniawi hidup berdampingan bukan dalam konflik, melainkan dalam koreografi"?',
        "quick_note": 'Kata "choreography" (tarian teratur yang indah) menunjukkan unsur spiritual dan kehidupan modern/duniawi diseimbangkan secara artistik dan terarah tanpa saling bertabrakan (D).',
        "vocab": [{"w": "coexist", "m": "hidup berdampingan"}, {"w": "artfully", "m": "secara indah / penuh seni"}],
    },
    # ---------- Passage 4: Komodo Dragon ----------
    {
        "id": "Q_CBT_R04_1",
        "passage_id": "RC_CBT_04",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "What is the author's likely attitude toward the rise of ecotourism involving Komodo dragons, as described in paragraph 4?",
        "options": {
            "A": "Optimistic, as it guarantees species survival",
            "B": "Skeptical, acknowledging both value and risk",
            "C": "Indifferent, viewing it as inevitable",
            "D": "Strongly critical of its commercialisation",
            "E": "Entirely supportive due to its educational potential",
        },
        "answer": "B",
        "translation": "Bagaimana sikap penulis terhadap meningkatnya ekowisata Komodo seperti digambarkan di paragraf 4?",
        "quick_note": 'Paragraf 4 memakai pola "On the one hand... On the other... raising philosophical questions about commodifying rarity"—penulis bersikap skeptis/hati-hati dengan melihat sisi positif perlindungan sekaligus risiko komodifikasi (B).',
        "vocab": [{"w": "skeptical", "m": "skeptis / bersikap hati-hati"}, {"w": "commodifying", "m": "mengomersialkan / menjadikan komoditas"}],
    },
    {
        "id": "Q_CBT_R04_2",
        "passage_id": "RC_CBT_04",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'What is the most accurate meaning of the phrase "narrative continuity between mythos and environment" as used in paragraph 1?',
        "options": {
            "A": "An ongoing connection between cultural stories and the natural world",
            "B": "A series of interconnected legends about maritime trade",
            "C": "A contradiction between local folklore and scientific truth",
            "D": "A geographical shift that erased traditional beliefs",
            "E": "A linear timeline of colonial influences across the region",
        },
        "answer": "A",
        "translation": 'Apa arti paling tepat dari frasa "narrative continuity between mythos and environment" pada paragraf 1?',
        "quick_note": '"Continuity" = kesinambungan, "mythos" = cerita rakyat/mitos, "environment" = alam. Jadi maknanya adalah keterhubungan berkelanjutan antara cerita budaya lokal dan dunia alam (A)—bukan pertentangan (C).',
        "vocab": [{"w": "continuity", "m": "kesinambungan"}, {"w": "mythos", "m": "mitos / kisah budaya"}],
    },
    {
        "id": "Q_CBT_R04_3",
        "passage_id": "RC_CBT_04",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'Which of the following best explains the author\'s use of the term "paradox of the sublime" in paragraph 4?',
        "options": {
            "A": "The contradiction between its ancient origins and its modern threats",
            "B": "The discrepancy between conservation and tourism",
            "C": "The tension between scientific interest and aesthetic reverence",
            "D": "The irony that the creature inspires awe yet remains vulnerable",
            "E": "The Komodo dragon's reputation as both a divine symbol and a threat",
        },
        "answer": "C",
        "translation": 'Manakah yang paling tepat menjelaskan penggunaan istilah "paradox of the sublime" di paragraf 4?',
        "quick_note": 'Tepat setelah frasa itu penulis memberi penjelasannya sendiri: "it is at once a creature of scientific dissection and an artefact of human awe"—ketegangan antara kajian ilmiah dan kekaguman estetis/sakral (C).',
        "vocab": [{"w": "dissection", "m": "pembedahan / kajian ilmiah rinci"}, {"w": "awe", "m": "rasa takjub"}],
    },
    {
        "id": "Q_CBT_R04_4",
        "passage_id": "RC_CBT_04",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In paragraph 3, in the sentence "Yet, this terrestrial predator, Varanus komodoensis, exists not as a relic of fantasy but as a contemporary apex organism...", what does the word "this" refer to?',
        "options": {
            "A": "The large monitor lizard described earlier",
            "B": "The ecological theatre mentioned in the previous paragraph",
            "C": "The southeastern island itself",
            "D": "Wallace's evolutionary threshold",
            "E": "A legendary creature from native folklore",
        },
        "answer": "A",
        "translation": 'Pada paragraf 3, dalam kalimat "Yet, this terrestrial predator, Varanus komodoensis...", kata "this" merujuk pada:',
        "quick_note": 'Awal paragraf 3 memperkenalkan "the giant monitor lizard popularly, yet inaccurately, branded a dragon". Jadi "this terrestrial predator" merujuk langsung pada biawak raksasa (Komodo) yang baru dijelaskan (A).',
        "vocab": [{"w": "terrestrial predator", "m": "pemangsa darat"}, {"w": "apex organism", "m": "predator puncak"}],
    },
    {
        "id": "Q_CBT_R04_5",
        "passage_id": "RC_CBT_04",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "What can be inferred about the regions described in paragraph 2?",
        "options": {
            "A": "They are more culturally homogeneous than other parts of the archipelago",
            "B": "They were abandoned due to lack of natural resources",
            "C": "Their primary importance was economic rather than ecological",
            "D": "Their isolation contributed to the preservation of unique ecological systems",
            "E": "They were heavily colonised and industrialised during the spice trade era",
        },
        "answer": "D",
        "translation": "Apa yang dapat disimpulkan tentang wilayah-wilayah yang dijelaskan pada paragraf 2?",
        "quick_note": 'Paragraf 2 menjelaskan pulau-pulau timur yang dijaga arus berbahaya dan topografi terjal itu "remained biologically aloof" hingga menyimpan "biological holdover" purba—artinya keterisolasiannya menjaga ekosistem unik (D).',
        "vocab": [{"w": "treacherous", "m": "berbahaya / sulit dilalui"}, {"w": "holdover", "m": "peninggalan yang bertahan dari masa lalu"}],
    },
    # ---------- Passage 5: Salmon ----------
    {
        "id": "Q_CBT_R05_1",
        "passage_id": "RC_CBT_05",
        "pattern_tag": "Detail Tersurat (Stated Detail)",
        "prompt": "What does the author suggest about conservation efforts in paragraph 4?",
        "options": {
            "A": "They attempt to protect more than a species and protect a cultural cadence.",
            "B": "They have relied too heavily on indigenous rituals.",
            "C": "They focus solely on ecological metrics without philosophical reflection.",
            "D": "They are entirely ineffective due to conflicting ideologies.",
            "E": "They raise scientific awareness but neglect ethical concerns.",
        },
        "answer": "A",
        "translation": "Apa yang disampaikan penulis tentang upaya konservasi pada paragraf 4?",
        "quick_note": 'Paragraf 4 menekankan bahwa hilangnya salmon berarti lebih dari sekadar kepunahan spesies ("more than the erosion of a species"), melainkan hilangnya ritme dan ritual purba—sehingga konservasi menjaga spesies sekaligus ritme budaya (A).',
        "vocab": [{"w": "cadence", "m": "irama / ritme alami"}, {"w": "safeguard", "m": "melindungi / menjaga"}],
    },
    {
        "id": "Q_CBT_R05_2",
        "passage_id": "RC_CBT_05",
        "pattern_tag": "Ide Utama (Main Idea)",
        "prompt": "What is the primary function of paragraph 2 in the passage?",
        "options": {
            "A": "To describe the genetic structure of migratory fish species",
            "B": "To elaborate on the navigational intelligence of anadromous fish",
            "C": "To provide a historical timeline of salmonid development",
            "D": "To contrast river and ocean species based on behaviour",
            "E": "To introduce an example of estuarine fish that migrate aimlessly",
        },
        "answer": "B",
        "translation": "Apa fungsi utama paragraf 2 dalam bacaan tersebut?",
        "quick_note": 'Paragraf 2 berfokus menguraikan kemampuan navigasi luar biasa ikan anadromous (kimiawi, magnetik, ingatan) yang pulang tepat ke sungai kelahirannya tanpa tersesat (B).',
        "vocab": [{"w": "elaborate on", "m": "menguraikan lebih lanjut"}, {"w": "anadromous", "m": "ikan yang bermigrasi dari laut ke sungai"}],
    },
    {
        "id": "Q_CBT_R05_3",
        "passage_id": "RC_CBT_05",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'What can be inferred from the phrase "compelling biologists to reimagine evolutionary imperatives as cyclical rather than linear"?',
        "options": {
            "A": "Transitional waters reverse the direction of natural selection.",
            "B": "Evolution has stopped progressing due to environmental constraints.",
            "C": "Some species defy the typical model of irreversible adaptation.",
            "D": "Biologists are abandoning Darwinian models in estuarine contexts.",
            "E": "Evolutionary biology has recently become circular in methodology.",
        },
        "answer": "C",
        "translation": 'Apa yang bisa disimpulkan dari frasa "mendorong ahli biologi membayangkan ulang dorongan evolusi secara siklikal, bukan linear"?',
        "quick_note": 'Ikan seperti salmon mampu berulang kali mengubah fisiologinya antara air tawar dan air asin ("cyclical rather than linear"), artinya beberapa spesies melampaui pola adaptasi satu arah yang tak bisa balik (C).',
        "vocab": [{"w": "imperatives", "m": "dorongan / keharusan biologis"}, {"w": "irreversible", "m": "tidak dapat dibalikkan"}],
    },
    {
        "id": "Q_CBT_R05_4",
        "passage_id": "RC_CBT_05",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In the sentence "It would mark the silencing of a rhythm older than language," what does the pronoun "It" refer to?',
        "options": {
            "A": "The failure of ecological discourse",
            "B": "The erosion of Indigenous customs",
            "C": "The loss of the salmon species",
            "D": "The extinction of all freshwater fish",
            "E": "The collapse of dam infrastructure",
        },
        "answer": "C",
        "translation": 'Dalam kalimat "It would mark the silencing of a rhythm older than language", kata ganti "It" merujuk pada:',
        "quick_note": 'Kalimat tepat sebelumnya berbunyi: "The salmon ... whose loss would signify more than the erosion of a species. It would mark..." Jadi "It" merujuk langsung pada hilangnya spesies salmon tersebut (C).',
        "vocab": [{"w": "silencing", "m": "pembungkaman / berhentinya"}, {"w": "erosion", "m": "pengikisan / kepunahan"}],
    },
    {
        "id": "Q_CBT_R05_5",
        "passage_id": "RC_CBT_05",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In the context of paragraph 3, what is the most accurate meaning of the word "rite" in the phrase "a final rite of generational sacrifice"?',
        "options": {
            "A": "A socially imposed expectation",
            "B": "A seasonal migration trend",
            "C": "A random biological act",
            "D": "A sacred ceremonial obligation",
            "E": "A biologically unnecessary event",
        },
        "answer": "D",
        "translation": 'Dalam konteks paragraf 3, apa arti paling akurat kata "rite" dalam frasa "a final rite of generational sacrifice"?',
        "quick_note": 'Kata "rite" (ritus) bermakna upacara/kewajiban seremonial yang sakral (D), dipakai penulis untuk mengangkat proses pemijahan akhir salmon yang berakhir dengan kematiannya demi generasi baru.',
        "vocab": [{"w": "rite", "m": "ritus / upacara sakral"}, {"w": "spawning", "m": "pemijahan / pelepasan telur ikan"}],
    },
    # ---------- Passage 6: Indonesian Teak ----------
    {
        "id": "Q_CBT_R06_1",
        "passage_id": "RC_CBT_06",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In paragraph 3, what does the pronoun "Its" in the sentence "Its grain, imbued with oils and silicates, resists decay with uncommon vigour" refer to?',
        "options": {
            "A": "The Indonesian teak tree",
            "B": "The golden patina produced by polishing",
            "C": "The international reputation of sculptors",
            "D": "Southeast Asia's maritime tradition",
            "E": "The crafting process of shipbuilders",
        },
        "answer": "A",
        "translation": 'Pada paragraf 3, kata ganti "Its" dalam kalimat "Its grain, imbued with oils and silicates..." merujuk pada:',
        "quick_note": 'Kalimat pembuka paragraf 3 memperkenalkan "Tectona grandis, more widely revered under its vernacular title as Indonesian teak". Jadi "Its grain" (serat kayunya) jelas merujuk pada pohon jati Indonesia (A).',
        "vocab": [{"w": "grain", "m": "serat kayu"}, {"w": "vigour", "m": "kekuatan / ketangguhan"}],
    },
    {
        "id": "Q_CBT_R06_2",
        "passage_id": "RC_CBT_06",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'Why does the author include the phrase "not solely with matters of silviculture, but with the narratives of identity"?',
        "options": {
            "A": "To stress that teak conservation is largely an economic issue",
            "B": "To critique the lack of international funding for teak reforestation",
            "C": "To highlight the symbolic and cultural dimensions of forest preservation",
            "D": "To argue that forest science should focus more on biodiversity",
            "E": "To suggest that indigenous stories have little role in modern forestry",
        },
        "answer": "C",
        "translation": 'Mengapa penulis menyertakan frasa "bukan semata urusan silvikultur, melainkan narasi identitas"?',
        "quick_note": 'Struktur "not solely X, but Y" dipakai penulis untuk menegaskan bahwa pelestarian hutan jati tidak cuma soal teknis kehutanan (silvikultur), tapi juga dimensi simbolis, identitas, dan budaya masyarakat (C).',
        "vocab": [{"w": "silviculture", "m": "ilmu budidaya hutan"}, {"w": "preservation", "m": "pelestarian"}],
    },
    {
        "id": "Q_CBT_R06_3",
        "passage_id": "RC_CBT_06",
        "pattern_tag": "Ide Utama (Main Idea)",
        "prompt": "What is the main purpose of the first paragraph?",
        "options": {
            "A": "To argue for the superiority of tropical hardwoods in global trade",
            "B": "To establish a philosophical framework linking materials to meaning",
            "C": "To describe the utilitarian use of wood in subsistence societies",
            "D": "To introduce the geographical origins of Tectona grandis",
            "E": "To provide a historical overview of Southeast Asian woodcraft",
        },
        "answer": "B",
        "translation": "Apa tujuan utama paragraf pertama?",
        "quick_note": 'Paragraf 1 membuka dengan gagasan besar bahwa benda alam tidak sekadar fungsional, melainkan mencerminkan makna budaya dan filosofi ("matter has always mirrored meaning")—membangun kerangka filosofis sebelum membahas jati (B).',
        "vocab": [{"w": "framework", "m": "kerangka berpikir"}, {"w": "utilitarian", "m": "semata-mata bersifat praktis"}],
    },
    {
        "id": "Q_CBT_R06_4",
        "passage_id": "RC_CBT_06",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "Which of the following best reflects the author's attitude toward the conservation of Indonesian teak?",
        "options": {
            "A": "It involves complex and intertwined challenges beyond forestry",
            "B": "It is a futile effort due to unstoppable commercial pressures",
            "C": "It is an issue best addressed by technological innovation",
            "D": "It can be resolved with stricter legal sanctions on logging",
            "E": "It depends entirely on empowering local traders and artisans",
        },
        "answer": "A",
        "translation": "Manakah yang paling mencerminkan sikap penulis terhadap konservasi kayu jati Indonesia?",
        "quick_note": 'Paragraf 4 menyebut langsung "a host of interlaced dilemmas—ethical, ecological, and economic" plus hak adat, geopolitik, dan identitas—tantangan yang kompleks dan saling terkait melampaui soal kehutanan (A).',
        "vocab": [{"w": "intertwined", "m": "saling terkait erat"}, {"w": "futile", "m": "sia-sia"}],
    },
    {
        "id": "Q_CBT_R06_5",
        "passage_id": "RC_CBT_06",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, what is the most appropriate meaning of the word "curated" in the phrase "curated biomes"?',
        "options": {
            "A": "Carefully selected and maintained by human intention",
            "B": "Naturally occurring in untouched ecosystems",
            "C": "Randomly scattered by nature",
            "D": "Destroyed and replaced due to commercial logging",
            "E": "Artificially simulated by laboratories",
        },
        "answer": "A",
        "translation": 'Pada paragraf 2, apa makna paling tepat dari kata "curated" dalam frasa "curated biomes"?',
        "quick_note": 'Teks mengontraskan: hutan jati "seldom accidental in composition; rather, they represent curated biomes, influenced by ancestral forestry..." Jadi "curated" berarti sengaja dipilih, ditanam, dan dikelola oleh manusia (A).',
        "vocab": [{"w": "curated", "m": "dipilih dan dirawat secara terencana"}, {"w": "biomes", "m": "ekosistem / bioma"}],
    },
    # ---------- Passage 7: Rubber Latex ----------
    {
        "id": "Q_CBT_R07_1",
        "passage_id": "RC_CBT_07",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, what is the most appropriate interpretation of the phrase "served as both supplier and sufferer" in relation to the tropics?',
        "options": {
            "A": "They benefited equally from trade and biodiversity",
            "B": "They supported sustainable practices while growing economically",
            "C": "They provided natural resources yet endured exploitation",
            "D": "They were simultaneously exporters and colonial powers",
            "E": "They generated wealth but withheld it from global markets",
        },
        "answer": "C",
        "translation": 'Pada paragraf 2, apa tafsir paling tepat atas frasa "berperan sebagai pemasok sekaligus pihak yang menderita" terkait wilayah tropis?',
        "quick_note": 'Kalimat sebelumnya menyebut wilayah tropis kaya hayati tetapi "historically ensnared by extraction" di bawah modal kolonial—artinya mereka memasok bahan mentah sekaligus menanggung eksploitasi (C).',
        "vocab": [{"w": "extraction", "m": "pengerukan sumber daya"}, {"w": "endured", "m": "menanggung / mengalami"}],
    },
    {
        "id": "Q_CBT_R07_2",
        "passage_id": "RC_CBT_07",
        "pattern_tag": "Ide Utama (Main Idea)",
        "prompt": "What is the author's main rhetorical strategy in the first paragraph?",
        "options": {
            "A": "Juxtaposing past and present to illustrate commodity irrelevance",
            "B": "Minimising the role of botanical goods in geopolitical history",
            "C": "Arguing that economic theories undervalue raw materials",
            "D": "Tracing the evolution of trade to expose global inequality",
            "E": "Establishing a historical context that elevates minor commodities",
        },
        "answer": "E",
        "translation": "Apa strategi retorika utama penulis pada paragraf pertama?",
        "quick_note": 'Paragraf 1 menelusuri sejarah pasar dari barter ke perdagangan algoritmik untuk menekankan bahwa bahan botani yang tampak sederhana ("seemingly peripheral goods") justru sangat memengaruhi geopolitik dan revolusi industri (E).',
        "vocab": [{"w": "rhetorical strategy", "m": "strategi penyusunan argumen"}, {"w": "elevates", "m": "mengangkat peran penting"}],
    },
    {
        "id": "Q_CBT_R07_3",
        "passage_id": "RC_CBT_07",
        "pattern_tag": "Perbandingan Detail (Comparison)",
        "prompt": "Which of the following best summarises the contrast drawn in paragraph 4?",
        "options": {
            "A": "The opposition between macroeconomic forecasts and rural customs",
            "B": "The divergence between economic quantification and ethical implication",
            "C": "The conflict between environmental activism and financial gain",
            "D": "The gap between national policy and global economics",
            "E": "The separation between academic research and industrial application",
        },
        "answer": "B",
        "translation": "Manakah yang paling tepat merangkum kontras yang digambarkan di paragraf 4?",
        "quick_note": 'Paragraf 4 mempertentangkan kalibrasi angka pasar / "silence of the spreadsheet" (kuantifikasi ekonomi) dengan keadilan bagi petani / etika / "voice of the farmer" (implikasi etis) → B.',
        "vocab": [{"w": "quantification", "m": "perhitungan berbasis angka"}, {"w": "divergence", "m": "jurang perbedaan"}],
    },
    {
        "id": "Q_CBT_R07_4",
        "passage_id": "RC_CBT_07",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In paragraph 3, what does the pronoun "this" in the phrase "the market value of this agricultural sap fluctuates..." most specifically refer to?',
        "options": {
            "A": "The entire supply chain of tropical crops",
            "B": "The mechanism of speculative pricing",
            "C": "The physical product of rubber latex",
            "D": "Global fluctuations in exchange rates",
            "E": "The harvesting techniques employed by rural labourers",
        },
        "answer": "C",
        "translation": 'Pada paragraf 3, frasa "this agricultural sap" (getah pertanian ini) paling spesifik merujuk pada:',
        "quick_note": 'Kata "sap" berarti getah, dan kalimat tepat sebelumnya menyebut "Indonesia\'s rubber latex". Jadi "this agricultural sap" merujuk langsung pada produk fisik getah karet/lateks (C).',
        "vocab": [{"w": "sap", "m": "getah tumbuhan"}, {"w": "fluctuates", "m": "naik-turun tidak tetap"}],
    },
    {
        "id": "Q_CBT_R07_5",
        "passage_id": "RC_CBT_07",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'Why does the author include the phrase "the voice of the farmer and the silence of the spreadsheet"?',
        "options": {
            "A": "To criticise data-driven policy frameworks that exclude rural experience",
            "B": "To emphasise the sophistication of digital agricultural modelling",
            "C": "To praise financial systems that bring order to agricultural chaos",
            "D": "To suggest that spreadsheets have enabled greater farmer autonomy",
            "E": "To highlight how rural ignorance can undermine national planning",
        },
        "answer": "A",
        "translation": 'Mengapa penulis menutup dengan frasa "suara petani dan kebisuan lembar hitung (spreadsheet)"?',
        "quick_note": 'Frasa ini mengkritik sistem penetapan harga/kebijakan berbasis angka semata ("spreadsheet" yang bisu terhadap realitas hidup) yang mengabaikan pengalaman nyata para petani kecil di lapangan (A).',
        "vocab": [{"w": "exclude", "m": "mengesampingkan / tidak melibatkan"}, {"w": "autonomy", "m": "kemandirian"}],
    },
    # ---------- Passage 8: Singapore ----------
    {
        "id": "Q_CBT_R08_1",
        "passage_id": "RC_CBT_08",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In the final paragraph: "The challenge ahead is not one of construction, but of composition...". What does the word "construction" most specifically refer to in context?',
        "options": {
            "A": "The erection of modern buildings across the urban skyline",
            "B": "The phase of material and institutional development Singapore has already completed",
            "C": "The literal infrastructure of roads, bridges, and ports",
            "D": "The act of writing a new constitution",
            "E": "The legal foundation of statehood and sovereignty",
        },
        "answer": "B",
        "translation": 'Pada paragraf terakhir ("Tantangan ke depan bukan lagi soal konstruksi, melainkan komposisi"), kata "construction" merujuk paling spesifik pada:',
        "quick_note": 'Paragraf 2–3 menjelaskan Singapura sudah sukses membangun infrastruktur, ekonomi, dan tata kelola institusi. Jadi "not one of construction" berarti fase pembangunan fisik dan kelembagaan yang sudah berhasil diselesaikan (B), kini bergeser ke penyelarasan nilai ("composition").',
        "vocab": [{"w": "composition", "m": "penyelarasan / perpaduan unsur"}, {"w": "institutional", "m": "kelembagaan"}],
    },
    {
        "id": "Q_CBT_R08_2",
        "passage_id": "RC_CBT_08",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": "What is the author's attitude toward Singapore's internal dynamics as described in paragraph 4?",
        "options": {
            "A": "Cautiously reflective, acknowledging tensions beneath the surface",
            "B": "Pessimistic about its future role in regional politics",
            "C": "Dismissive of concerns related to cultural identity",
            "D": "Entirely admiring of its model of governance and order",
            "E": "Neutral and descriptive without moral evaluation",
        },
        "answer": "A",
        "translation": "Bagaimana sikap penulis terhadap dinamika internal Singapura di paragraf 4?",
        "quick_note": 'Paragraf 4 menulis "invited both admiration and unease" terkait kebebasan, identitas, dan pengawasan, lalu mengajak menyeimbangkan ambisi dengan refleksi—sikap reflektif yang hati-hati terhadap ketegangan di balik gemerlapnya (A).',
        "vocab": [{"w": "reflective", "m": "penuh perenungan"}, {"w": "dismissive", "m": "meremehkan / mengabaikan"}],
    },
    {
        "id": "Q_CBT_R08_3",
        "passage_id": "RC_CBT_08",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'What is implied by the phrase "achieved through civic intentionality rather than historical accident"?',
        "options": {
            "A": "The state was fortunate to have inherited colonial infrastructure",
            "B": "Singapore's development stemmed from carefully guided national policies",
            "C": "Regional instability paved the way for its accidental prominence",
            "D": "Its postcolonial rise was largely coincidental and unplanned",
            "E": "Civic intentionality is irrelevant in global economic development",
        },
        "answer": "B",
        "translation": 'Apa makna tersirat dari frasa "dicapai melalui kesengajaan sipil, bukan kebetulan sejarah"?',
        "quick_note": '"Civic intentionality" berarti kesengajaan terencana dalam tata kelola negara—menunjukkan kemajuan Singapura berasal dari kebijakan nasional yang dirancang matang (B), bukan keberuntungan atau kebetulan semata.',
        "vocab": [{"w": "intentionality", "m": "kesengajaan / perencanaan terarah"}, {"w": "stemmed from", "m": "berasal dari"}],
    },
    {
        "id": "Q_CBT_R08_4",
        "passage_id": "RC_CBT_08",
        "pattern_tag": "Ide Utama (Main Idea)",
        "prompt": "What is the main purpose of the first paragraph?",
        "options": {
            "A": "To trace the evolution of maritime boundaries in Asia",
            "B": "To highlight the irrelevance of geography in postcolonial discourse",
            "C": "To introduce the paradox of physical scale and geopolitical influence",
            "D": "To critique the oversimplification of regional trade routes",
            "E": "To explain how small states often fall victim to colonial cartography",
        },
        "answer": "C",
        "translation": "Apa tujuan utama paragraf pertama?",
        "quick_note": 'Paragraf 1 dibuka dan ditutup dengan gagasan inti: titik wilayah berukuran kecil ("modest geographical scale") bisa berpengaruh luar biasa besar ("disproportionately influential", "size is rendered irrelevant") → memperkenalkan paradoks ukuran fisik vs pengaruh geopolitik (C).',
        "vocab": [{"w": "disproportionately", "m": "jauh melampaui proporsi ukurannya"}, {"w": "paradox", "m": "paradoks / hal yang tampak bertolak belakang"}],
    },
    {
        "id": "Q_CBT_R08_5",
        "passage_id": "RC_CBT_08",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, what is the most accurate meaning of the phrase "architectural precision in governance"?',
        "options": {
            "A": "A meticulous and structured approach to state-building",
            "B": "The use of urban design as a tool of social control",
            "C": "An abstract theory of administrative minimalism",
            "D": "A political system based on democratic experimentation",
            "E": "The replication of colonial blueprints in modern administration",
        },
        "answer": "A",
        "translation": 'Pada paragraf 2, apa makna paling tepat dari frasa "ketepatan arsitektural dalam tata pemerintahan"?',
        "quick_note": 'Kata "architectural precision" dipakai sebagai metafora untuk gaya pemerintahan dan perencanaan pembangunan negara yang sangat rapi, teliti, dan terstruktur (A)—sejalan dengan "administrative discipline".',
        "vocab": [{"w": "meticulous", "m": "sangat teliti / cermat"}, {"w": "precision", "m": "ketepatan / presisi"}],
    },
    # ---------- Passage 9: Staple Foods ----------
    {
        "id": "Q_CBT_R09_1",
        "passage_id": "RC_CBT_09",
        "pattern_tag": "Arti Kata dari Konteks (Vocabulary)",
        "prompt": 'In paragraph 2, what does the word "cornerstone" most nearly mean in the phrase "the dietary cornerstone of a people"?',
        "options": {
            "A": "A minor but persistent tradition",
            "B": "A type of grain used for architectural metaphors",
            "C": "The symbolic expression of faith",
            "D": "The foundational element of nutrition and identity",
            "E": "A ceremonial food used in rituals only",
        },
        "answer": "D",
        "translation": 'Pada paragraf 2, apa arti terdekat kata "cornerstone" dalam frasa "the dietary cornerstone of a people"?',
        "quick_note": 'Kalimat berikutnya langsung menjelaskan bahwa "foundational provisions" ini menopang tubuh sekaligus meneguhkan identitas ("sustain much more than the body; they affirm identity")—elemen dasar gizi dan identitas masyarakat (D).',
        "vocab": [{"w": "cornerstone", "m": "fondasi / batu penjuru utama"}, {"w": "foundational", "m": "bersifat mendasar"}],
    },
    {
        "id": "Q_CBT_R09_2",
        "passage_id": "RC_CBT_09",
        "pattern_tag": "Rujukan Kata Ganti (Pronoun Reference)",
        "prompt": 'In paragraph 3, what does the pronoun "they" in the clause "the cultures they nourish" refer to?',
        "options": {
            "A": "Agricultural labourers",
            "B": "Nutritional guidelines",
            "C": "Religious dietary codes",
            "D": "Culinary philosophies",
            "E": "Staple food types",
        },
        "answer": "E",
        "translation": 'Pada paragraf 3, kata ganti "they" dalam klausa "the cultures they nourish" merujuk pada:',
        "quick_note": 'Kalimat pembukanya berbunyi: "Across continents, these dietary keystones emerge in forms as diverse as the cultures they nourish." Subjek jamaknya adalah "these dietary keystones" = jenis-jenis makanan pokok (E).',
        "vocab": [{"w": "nourish", "m": "memberi gizi / menghidupi"}, {"w": "staple food", "m": "makanan pokok"}],
    },
    {
        "id": "Q_CBT_R09_3",
        "passage_id": "RC_CBT_09",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'Why does the author refer to staple foods as "a form of collective autobiography"?',
        "options": {
            "A": "They have been heavily documented in ancient religious texts",
            "B": "They symbolise the individual's relationship with hunger and gluttony",
            "C": "They record environmental changes more accurately than scientific data",
            "D": "They provide objective records of seasonal crop rotation",
            "E": "They reflect not only the personal diet but also the historical journey of a people",
        },
        "answer": "E",
        "translation": 'Mengapa penulis menyebut makanan pokok sebagai "bentuk autobiografi kolektif"?',
        "quick_note": 'Paragraf 4 menjelaskan tiap tanaman pokok bukan sekadar produk pertanian, melainkan membawa bahasa, sejarah politik, upacara, dan kisah panjang suatu bangsa (E).',
        "vocab": [{"w": "collective", "m": "bersama / milik suatu bangsa"}, {"w": "gluttony", "m": "kerakusan makan"}],
    },
    {
        "id": "Q_CBT_R09_4",
        "passage_id": "RC_CBT_09",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'What best describes the author\'s sentiment in the final sentence: "whether, in the churn of modern abundance, we still know how to listen"?',
        "options": {
            "A": "Elegiac and contemplative about cultural disconnection",
            "B": "Playfully sarcastic about culinary elitism",
            "C": "Cautiously optimistic about global food security",
            "D": "Aggressively critical of food trends and modern diets",
            "E": "Cynical toward industrial agriculture",
        },
        "answer": "A",
        "translation": 'Manakah yang paling tepat menggambarkan perasaan penulis pada kalimat terakhir?',
        "quick_note": 'Pertanyaan penutup "apakah di tengah kelimpahan modern kita masih tahu cara mendengarkan kisah makanan pokok kita" bernada haru dan reflektif/merenung (elegiac and contemplative) atas terputusnya ikatan budaya (A).',
        "vocab": [{"w": "elegiac", "m": "bernada haru / sendu"}, {"w": "contemplative", "m": "penuh perenungan"}],
    },
    {
        "id": "Q_CBT_R09_5",
        "passage_id": "RC_CBT_09",
        "pattern_tag": "Kesimpulan / Detail Tersirat (Inference)",
        "prompt": 'What can be inferred from the phrase "civilisations have not merely responded to their environments; they have negotiated with them"?',
        "options": {
            "A": "Environmental conditions dictated all cultural progress",
            "B": "Civilisations generally avoided adapting to harsh environments",
            "C": "Humans often overpowered nature through early technology",
            "D": "The development of agriculture was primarily accidental",
            "E": "Human interaction with the environment was dynamic and reciprocal",
        },
        "answer": "E",
        "translation": 'Apa yang dapat disimpulkan dari kalimat "peradaban tidak sekadar merespons lingkungan, melainkan bernegosiasi dengannya"?',
        "quick_note": 'Kata "negotiated" (bernegosiasi) plus kalimat berikutnya ("the terrain was not passive; it instructed, permitted, and at times resisted") menunjukkan hubungan timbal balik dan dinamis antara manusia dan alam (E).',
        "vocab": [{"w": "reciprocal", "m": "timbal balik / saling memengaruhi"}, {"w": "negotiated", "m": "bernegosiasi / berinteraksi aktif"}],
    },
]

# ================= 26 VERIFIED STRUCTURE QUESTIONS (5 OPTIONS A–E) =================
STRUCTURE_QUESTIONS = [
    {
        "id": "Q_CBT_S01",
        "pattern_tag": "Kata Benda vs Kata Sifat",
        "prompt": "His _____ of the technical terminology made the lecture more accessible.",
        "options": {
            "A": "simplifying",
            "B": "simpleness",
            "C": "simplifies",
            "D": "simplification",
            "E": "simplified",
        },
        "answer": "D",
        "translation": "Penyederhanaannya terhadap istilah teknis membuat kuliah itu lebih mudah dipahami.",
        "quick_note": 'Posisi di antara "His" (kata ganti milik) dan "of ..." wajib diisi Kata Benda (Noun). Kata benda baku untuk proses menyederhanakan adalah "simplification" (D), bukan verb "simplifies" atau adjektif.',
        "vocab": [{"w": "simplification", "m": "penyederhanaan"}, {"w": "accessible", "m": "mudah dipahami / diakses"}],
    },
    {
        "id": "Q_CBT_S02",
        "pattern_tag": "Kata Penghubung (because vs because of)",
        "prompt": "The new guidelines are strict _____ they are considered necessary for safety.",
        "options": {
            "A": "Similarly",
            "B": "Therefore",
            "C": "Nevertheless",
            "D": "Even though",
            "E": "Because",
        },
        "answer": "E",
        "translation": "Pedoman baru itu ketat karena dianggap perlu demi keselamatan.",
        "quick_note": 'Dua klausa ini punya hubungan sebab-akibat ("ketat" adalah akibat, "dianggap perlu demi keselamatan" adalah alasannya). Penghubung klausa sebab adalah "Because" (E).',
        "vocab": [{"w": "guidelines", "m": "pedoman / panduan"}, {"w": "strict", "m": "ketat"}],
    },
    {
        "id": "Q_CBT_S03",
        "pattern_tag": "Pasangan kata tetap (Preposisi)",
        "prompt": "The manager turned a blind eye _____ the employee's repeated tardiness.",
        "options": {"A": "to", "B": "toward", "C": "against", "D": "for", "E": "on"},
        "answer": "A",
        "translation": "Manajer itu menutup mata terhadap keterlambatan karyawan yang berulang-ulang.",
        "quick_note": 'Idiom baku bahasa Inggris adalah "turn a blind eye to" (pura-pura tidak melihat / membiarkan). Pasangan kata depannya wajib "to" (A).',
        "vocab": [{"w": "turn a blind eye to", "m": "menutup mata / membiarkan"}, {"w": "tardiness", "m": "keterlambatan"}],
    },
    {
        "id": "Q_CBT_S04",
        "pattern_tag": "Siapa pelaku kegiatan di awal kalimat?",
        "prompt": "_____ the confidential memorandum detailing the merger, the executive summary failed to mention the antitrust implications.",
        "options": {
            "A": "After the board reviewed",
            "B": "Despite having reviewed",
            "C": "Although reviewed",
            "D": "While they were reviewing",
            "E": "After reviewing",
        },
        "answer": "A",
        "translation": "Setelah dewan meninjau memo rahasia yang merinci merger itu, ringkasan eksekutif tersebut gagal menyebutkan dampak antimonopoli.",
        "quick_note": 'Subjek klausa utama adalah "the executive summary" (dokumen, bukan manusia). Opsi B dan E salah karena membuat seolah-olah dokumen yang "meninjau" memo (dangling modifier). Hanya A yang punya pelaku jelas ("the board") dan struktur lengkap.',
        "vocab": [{"w": "confidential", "m": "rahasia"}, {"w": "implications", "m": "dampak / akibat"}],
    },
    {
        "id": "Q_CBT_S05",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "Rarely _____ such unanimity among economists with differing schools of thought.",
        "options": {
            "A": "we see",
            "B": "we had seen",
            "C": "did we see",
            "D": "have we saw",
            "E": "we did see",
        },
        "answer": "C",
        "translation": "Jarang sekali kita melihat kesepakatan bulat seperti itu di kalangan ekonom dari aliran pemikiran yang berbeda.",
        "quick_note": 'Kalau kalimat diawali kata bermakna negatif/jarang seperti "Rarely / Seldom / Never", susunannya dibalik (inversi): Kata bantu + Subjek + V1 → "did we see" (C). Opsi D salah karena setelah "have" harus V3 ("seen", bukan "saw").',
        "vocab": [{"w": "unanimity", "m": "kesepakatan bulat"}, {"w": "schools of thought", "m": "aliran pemikiran"}],
    },
    {
        "id": "Q_CBT_S06",
        "pattern_tag": "Kesesuaian Kata Kerja (Subject-Verb)",
        "prompt": "What the minister proposed during the session _____ quite contrary to the established doctrines.",
        "options": {"A": "are", "B": "were", "C": "being", "D": "is", "E": "have been"},
        "answer": "D",
        "translation": "Apa yang diusulkan menteri selama sidang itu cukup bertentangan dengan doktrin yang sudah mapan.",
        "quick_note": 'Subjek berupa klausa benda ("What the minister proposed..." = apa yang diusulkan menteri) selalu dihitung TUNGGAL, sehingga wajib memakai kata kerja tunggal "is" (D).',
        "vocab": [{"w": "contrary to", "m": "bertentangan dengan"}, {"w": "doctrines", "m": "doktrin / prinsip baku"}],
    },
    {
        "id": "Q_CBT_S07",
        "pattern_tag": "Kalimat Aktif (me-) vs Pasif (di-)",
        "prompt": "The committee demands transparency, accountability, and that actions _____ accordingly.",
        "options": {
            "A": "have been taken",
            "B": "taken",
            "C": "take",
            "D": "are taking",
            "E": "be taken",
        },
        "answer": "E",
        "translation": "Komite menuntut transparansi, akuntabilitas, dan agar tindakan diambil sebagaimana mestinya.",
        "quick_note": 'Setelah kata kerja tuntutan/saran seperti "demands that ...", dipakai bentuk subjunctive (V1 polos). Karena "actions" (tindakan) itu DI-ambil (pasif), bentuk V1 polos pasifnya adalah "be taken" (E).',
        "vocab": [{"w": "accountability", "m": "pertanggungjawaban"}, {"w": "accordingly", "m": "sebagaimana mestinya"}],
    },
    {
        "id": "Q_CBT_S08",
        "pattern_tag": "Pasangan kata tetap (Preposisi)",
        "prompt": "The new legislation was aimed _____ curbing corporate monopolies.",
        "options": {"A": "to", "B": "on", "C": "for", "D": "upon", "E": "at"},
        "answer": "E",
        "translation": "Undang-undang baru itu ditujukan untuk menahan monopoli perusahaan.",
        "quick_note": 'Pasangan tetapnya adalah "be aimed at + V-ing" (ditujukan untuk ...). Karena setelah garis kosong ada V-ing ("curbing"), jawabannya pasti "at" (E).',
        "vocab": [{"w": "legislation", "m": "undang-undang / peraturan"}, {"w": "curbing", "m": "mengekang / membatasi"}],
    },
    {
        "id": "Q_CBT_S09",
        "pattern_tag": "Kalimat Aktif (me-) vs Pasif (di-)",
        "prompt": "That the artefacts _____ from the tomb without proper documentation is a matter of serious concern.",
        "options": {
            "A": "was removed",
            "B": "were removed",
            "C": "had been removing",
            "D": "has removed",
            "E": "are removing",
        },
        "answer": "B",
        "translation": "Bahwa artefak-artefak itu dipindahkan dari makam tanpa dokumentasi yang layak adalah masalah serius.",
        "quick_note": '"The artefacts" adalah benda jamak (banyak) yang DI-pindahkan (pasif), bukan memindahkan sendiri. Jadi butuh pasif jamak "were removed" (B).',
        "vocab": [{"w": "artefacts", "m": "artefak / benda peninggalan sejarah"}, {"w": "tomb", "m": "makam kuno"}],
    },
    {
        "id": "Q_CBT_S10",
        "pattern_tag": "Perbandingan (Jumlah & Perbandingan)",
        "prompt": "The new diagnostic tool is far more accurate than _____ previously employed.",
        "options": {"A": "that", "B": "one", "C": "them", "D": "which", "E": "those"},
        "answer": "A",
        "translation": "Alat diagnostik baru itu jauh lebih akurat dibandingkan alat yang dipakai sebelumnya.",
        "quick_note": 'Dalam perbandingan formal bahasa Inggris, kata ganti pengganti benda tunggal ("the diagnostic tool") sebelum frasa penjelas ("previously employed") adalah "that" (A)—sedangkan "those" dipakai untuk benda jamak.',
        "vocab": [{"w": "diagnostic", "m": "diagnostik / pendeteksi"}, {"w": "employed", "m": "digunakan / dipakai"}],
    },
    {
        "id": "Q_CBT_S11",
        "pattern_tag": "Penekanan waktu (Not until)",
        "prompt": "Not until the auditor submitted his report _____ the discrepancies become evident.",
        "options": {"A": "did", "B": "was", "C": "had", "D": "has", "E": "does"},
        "answer": "A",
        "translation": "Baru setelah auditor menyerahkan laporannya, ketidaksesuaian itu menjadi jelas.",
        "quick_note": 'Kalimat yang diawali "Not until ..." membalik (inversi) klausa utamanya: kata bantu + subjek + V1. Karena ada kata lampau "submitted" dan V1 polos "become", kata bantu yang tepat adalah "did" (A).',
        "vocab": [{"w": "discrepancies", "m": "perbedaan / kejanggalan data"}, {"w": "evident", "m": "jelas terlihat"}],
    },
    {
        "id": "Q_CBT_S12",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "If he _____ his data more carefully, the experiment might not have failed.",
        "options": {
            "A": "would analyse",
            "B": "analyses",
            "C": "were analysing",
            "D": "has analysed",
            "E": "had analysed",
        },
        "answer": "E",
        "translation": "Seandainya ia telah menganalisis datanya lebih teliti, eksperimen itu mungkin tidak akan gagal.",
        "quick_note": 'Klausa hasil memakai "might not have failed" (pengandaian masa lalu / Conditional Tipe 3). Pasangannya pada klausa "If" wajib Past Perfect (had + V3) → "had analysed" (E).',
        "vocab": [{"w": "analysed", "m": "menganalisis"}, {"w": "experiment", "m": "percobaan / eksperimen"}],
    },
    {
        "id": "Q_CBT_S13",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "It is essential that the technician _____ present before any adjustments are made.",
        "options": {"A": "was", "B": "is", "C": "will be", "D": "be", "E": "are"},
        "answer": "D",
        "translation": "Sangat penting bahwa teknisi itu hadir sebelum penyesuaian apa pun dilakukan.",
        "quick_note": 'Setelah ungkapan keharusan "It is essential / important / necessary that ...", kata kerja wajib memakai bentuk dasar polos (subjunctive), yaitu "be" (D), bukan "is" atau "was".',
        "vocab": [{"w": "essential", "m": "sangat penting / wajib"}, {"w": "adjustments", "m": "penyesuaian / penyetelan"}],
    },
    {
        "id": "Q_CBT_S14",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "The scientist whom the committee acknowledged as the pioneer of the technique _____ a keynote speech.",
        "options": {
            "A": "delivering",
            "B": "was deliver",
            "C": "delivered",
            "D": "deliver",
            "E": "had delivering",
        },
        "answer": "C",
        "translation": "Ilmuwan yang diakui komite sebagai pelopor teknik itu menyampaikan pidato utama.",
        "quick_note": 'Abaikan anak kalimat penjelas ("whom the committee acknowledged..."). Subjek utamanya "The scientist" (tunggal, konteks lampau "acknowledged") belum punya kata kerja utama—hanya "delivered" (C) yang benar.',
        "vocab": [{"w": "pioneer", "m": "pelopor / perintis"}, {"w": "keynote speech", "m": "pidato utama"}],
    },
    {
        "id": "Q_CBT_S15",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "By the time the governor arrives, the reporters _____ for over two hours in the pressroom.",
        "options": {
            "A": "will have been waiting",
            "B": "will be waiting",
            "C": "have been waiting",
            "D": "had waited",
            "E": "would wait",
        },
        "answer": "A",
        "translation": "Pada saat gubernur tiba nanti, para wartawan akan sudah menunggu lebih dari dua jam di ruang pers.",
        "quick_note": 'Gabungan penanda "By the time + V1 (arrives)" dan durasi "for over two hours" adalah ciri khas Future Perfect Continuous ("will have been + V-ing") → "will have been waiting" (A).',
        "vocab": [{"w": "by the time", "m": "pada saat nanti"}, {"w": "pressroom", "m": "ruang pers / wartawan"}],
    },
    {
        "id": "Q_CBT_S16",
        "pattern_tag": "Kata Ganti (Pronoun)",
        "prompt": 'The council rejected the proposal because it did not address environmental concerns. What does "it" refer to?',
        "options": {
            "A": "The concern",
            "B": "The environment",
            "C": "The rejection",
            "D": "The council",
            "E": "The proposal",
        },
        "answer": "E",
        "translation": 'Dewan menolak proposal itu karena tidak membahas masalah lingkungan. Kata "it" merujuk pada:',
        "quick_note": 'Yang seharusnya membahas masalah lingkungan lalu ditolak oleh dewan adalah proposalnya ("the proposal") → E.',
        "vocab": [{"w": "rejected", "m": "menolak"}, {"w": "address", "m": "membahas / menangani"}],
    },
    {
        "id": "Q_CBT_S17",
        "pattern_tag": "Tunggal & Jamak (Kata Benda)",
        "prompt": "The environmental report was full of alarming _____ about biodiversity loss.",
        "options": {
            "A": "predictions",
            "B": "predictable",
            "C": "predicted",
            "D": "predict",
            "E": "prediction",
        },
        "answer": "A",
        "translation": "Laporan lingkungan itu penuh dengan prediksi yang mengkhawatirkan tentang hilangnya keanekaragaman hayati.",
        "quick_note": 'Setelah "full of + kata sifat (alarming)", kita butuh Kata Benda (Noun). Karena "prediction" dapat dihitung dan tidak ada kata "a", bentuk yang benar adalah jamak "predictions" (A).',
        "vocab": [{"w": "alarming", "m": "mengkhawatirkan"}, {"w": "biodiversity", "m": "keanekaragaman hayati"}],
    },
    {
        "id": "Q_CBT_S18",
        "pattern_tag": "Bentuk Seragam (Parallel)",
        "prompt": "He is known for speaking eloquently, thinking critically, and _____ with precision.",
        "options": {"A": "write", "B": "wrote", "C": "writing", "D": "written", "E": "writes"},
        "answer": "C",
        "translation": "Ia dikenal karena berbicara dengan fasih, berpikir kritis, dan menulis dengan cermat.",
        "quick_note": 'Aturan kesejajaran (parallel structure): deretan kata yang dihubungkan "and" harus sama bentuknya. Karena sebelumnya "speaking" (V-ing) dan "thinking" (V-ing), selanjutnya wajib "writing" (C).',
        "vocab": [{"w": "eloquently", "m": "dengan fasih / meyakinkan"}, {"w": "precision", "m": "ketepatan / kecermatan"}],
    },
    {
        "id": "Q_CBT_S19",
        "pattern_tag": "Pasangan kata tetap (Preposisi)",
        "prompt": "The general remained indifferent _____ the growing unrest among his troops.",
        "options": {"A": "against", "B": "about", "C": "with", "D": "for", "E": "to"},
        "answer": "E",
        "translation": "Jenderal itu tetap acuh tak acuh terhadap keresahan yang meningkat di antara pasukannya.",
        "quick_note": 'Pasangan tetap (collocation) dari kata sifat "indifferent" (acuh tak acuh) selalu memakai kata depan "to" → "indifferent to" (E).',
        "vocab": [{"w": "indifferent to", "m": "acuh tak acuh terhadap"}, {"w": "unrest", "m": "keresahan / gejolak"}],
    },
    {
        "id": "Q_CBT_S20",
        "pattern_tag": "Penghubung (who/which/where)",
        "prompt": "The man _____ outside the courthouse was eventually escorted away by the police.",
        "options": {
            "A": "is shouting",
            "B": "who was shouting",
            "C": "which shouted",
            "D": "shouted",
            "E": "who shouting",
        },
        "answer": "B",
        "translation": "Pria yang sedang berteriak di luar gedung pengadilan itu akhirnya digiring menjauh oleh polisi.",
        "quick_note": 'Kalimat ini sudah punya kata kerja utama "was escorted". Untuk menerangkan "The man" (orang), kita pakai anak kalimat dengan "who" + verb lengkap → "who was shouting" (B). Opsi C salah ("which" untuk benda), E salah (tanpa "was").',
        "vocab": [{"w": "courthouse", "m": "gedung pengadilan"}, {"w": "escorted", "m": "dikawal / digiring"}],
    },
    {
        "id": "Q_CBT_S21",
        "pattern_tag": "Bentuk Kata Kerja",
        "prompt": "The manuscript, which no publisher so far _____, is considered a masterpiece by several literary critics.",
        "options": {
            "A": "accepts",
            "B": "had accepted",
            "C": "is accepted",
            "D": "has accepted",
            "E": "will accept",
        },
        "answer": "D",
        "translation": "Naskah itu, yang sejauh ini belum diterima penerbit mana pun, dianggap sebagai mahakarya oleh beberapa kritikus sastra.",
        "quick_note": 'Penanda waktu "so far" (sejauh ini, dari dulu sampai sekarang) adalah sinyal kuat Present Perfect (has/have + V3). Karena "no publisher" tunggal dan aktif, jawabannya "has accepted" (D).',
        "vocab": [{"w": "manuscript", "m": "naskah tulisan"}, {"w": "so far", "m": "sejauh ini"}],
    },
    {
        "id": "Q_CBT_S22",
        "pattern_tag": "Kalimat Aktif (me-) vs Pasif (di-)",
        "prompt": "Documents _____ during the renovation were carefully archived.",
        "options": {
            "A": "finding",
            "B": "that were finding",
            "C": "which found",
            "D": "found",
            "E": "having been found",
        },
        "answer": "D",
        "translation": "Dokumen-dokumen yang ditemukan selama renovasi diarsipkan dengan hati-hati.",
        "quick_note": 'Ini bentuk ringkas anak kalimat pasif: "Documents [which were] found during the renovation...". Karena dokumen itu DI-temukan (pasif), cukup pakai V3 "found" (D).',
        "vocab": [{"w": "archived", "m": "diarsipkan"}, {"w": "renovation", "m": "renovasi / pemugaran"}],
    },
    {
        "id": "Q_CBT_S23",
        "pattern_tag": "Dua kejadian berlangsung bersamaan di masa lalu",
        "prompt": "While the protest intensified outside, the negotiators _____ a resolution in the chamber.",
        "options": {
            "A": "were forging",
            "B": "had forged",
            "C": "have been forging",
            "D": "would forge",
            "E": "are forging",
        },
        "answer": "A",
        "translation": "Sementara aksi protes memanas di luar, para negosiator sedang merumuskan kesepakatan di dalam ruang sidang.",
        "quick_note": 'Kata "While" (sementara) dengan kejadian lampau ("intensified") menunjukkan aktivitas yang sedang berlangsung bersamaan di masa lalu → Past Continuous "were forging" (A).',
        "vocab": [{"w": "intensified", "m": "semakin memanas / meningkat"}, {"w": "forging", "m": "merumuskan / membentuk"}],
    },
    {
        "id": "Q_CBT_S24",
        "pattern_tag": "Kalimat Aktif (me-) vs Pasif (di-)",
        "prompt": "The refugees whose villages _____ by floods were given temporary shelters in the highlands.",
        "options": {
            "A": "had devastating",
            "B": "was devastating",
            "C": "were devastated",
            "D": "devastated",
            "E": "devastate",
        },
        "answer": "C",
        "translation": "Para pengungsi yang desanya dihancurkan oleh banjir diberi tempat penampungan sementara di dataran tinggi.",
        "quick_note": 'Ada penanda pasif "by floods" (oleh banjir) dan subjek jamak "villages" dalam konteks lampau ("were given"). Jadi butuh bentuk pasif jamak lampau: "were devastated" (C).',
        "vocab": [{"w": "refugees", "m": "pengungsi"}, {"w": "devastated", "m": "porak-poranda / dihancurkan"}],
    },
    {
        "id": "Q_CBT_S25",
        "pattern_tag": "Logika syarat 'kecuali jika / sampai' (unless / until)",
        "prompt": "Unless the report is submitted by noon, the committee _____ the application.",
        "options": {
            "A": "rejects",
            "B": "would rejecting",
            "C": "will reject",
            "D": "had rejected",
            "E": "rejected",
        },
        "answer": "C",
        "translation": "Kecuali jika laporan diserahkan sebelum tengah hari, komite akan menolak permohonan tersebut.",
        "quick_note": '"Unless" (= if not) diikuti Present Simple ("is submitted") merupakan kalimat syarat Tipe 1 untuk kejadian yang akan terjadi. Klausa hasilnya memakai "will + V1" → "will reject" (C).',
        "vocab": [{"w": "unless", "m": "kecuali jika"}, {"w": "submitted", "m": "diserahkan / dikumpulkan"}],
    },
    {
        "id": "Q_CBT_S26",
        "pattern_tag": "Kalimat Aktif (me-) vs Pasif (di-)",
        "prompt": "Several experimental treatments _____ by the ethics committee due to potential adverse effects.",
        "options": {
            "A": "were dismissing",
            "B": "have been dismissed",
            "C": "would be dismiss",
            "D": "had dismissed",
            "E": "have dismissed",
        },
        "answer": "B",
        "translation": "Beberapa pengobatan eksperimental telah ditolak oleh komite etik karena potensi efek samping yang merugikan.",
        "quick_note": 'Penanda "by the ethics committee" menunjukkan kalimat pasif (be + V3). Satu-satunya bentuk pasif yang benar secara tata bahasa adalah "have been dismissed" (B); opsi C salah karena pakai "dismiss" (V1, bukan V3).',
        "vocab": [{"w": "dismissed", "m": "ditolak / dihentikan"}, {"w": "adverse effects", "m": "efek samping merugikan"}],
    },
]


def migrate_questions_table_for_5_options(conn: sqlite3.Connection) -> None:
    """Upgrade questions CHECK constraint from A-D to A-E while preserving 100% of existing rows."""
    row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='questions'"
    ).fetchone()
    if row and "'E'" in (row[0] or ""):
        print("Schema already supports answer 'E' — skipping table migration.")
        return

    print("Migrating `questions` table CHECK constraint to allow answers A-E...")
    conn.execute("PRAGMA foreign_keys = OFF;")
    conn.execute("BEGIN;")
    try:
        conn.execute("DROP VIEW IF EXISTS v_corpus_summary;")
        conn.execute("ALTER TABLE questions RENAME TO questions_old;")
        conn.execute(
            """
            CREATE TABLE questions (
              id TEXT PRIMARY KEY,
              section TEXT NOT NULL CHECK (section IN ('structure', 'written', 'listening', 'reading')),
              pattern_tag TEXT NOT NULL,
              difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('standard', 'hard')),
              source_id TEXT NOT NULL REFERENCES sources(id),
              passage_id TEXT REFERENCES passages(id),
              track_id TEXT REFERENCES audio_tracks(id),
              prompt TEXT NOT NULL,
              options_json TEXT NOT NULL,
              answer TEXT NOT NULL CHECK (answer IN ('A', 'B', 'C', 'D', 'E')),
              translation TEXT NOT NULL DEFAULT '',
              quick_note TEXT NOT NULL DEFAULT '',
              vocab_json TEXT NOT NULL DEFAULT '[]'
            );
            """
        )
        conn.execute(
            """
            INSERT INTO questions
              (id, section, pattern_tag, difficulty, source_id, passage_id, track_id,
               prompt, options_json, answer, translation, quick_note, vocab_json)
            SELECT
              id, section, pattern_tag, difficulty, source_id, passage_id, track_id,
              prompt, options_json, answer, translation, quick_note, vocab_json
            FROM questions_old;
            """
        )
        conn.execute("DROP TABLE questions_old;")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(section);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_questions_section_diff ON questions(section, difficulty);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_questions_passage ON questions(passage_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_questions_track ON questions(track_id);")
        conn.execute(
            """
            CREATE VIEW IF NOT EXISTS v_corpus_summary AS
            SELECT
              q.section,
              q.difficulty,
              s.name AS source_name,
              s.license,
              COUNT(*) AS total_questions
            FROM questions q
            JOIN sources s ON s.id = q.source_id
            GROUP BY q.section, q.difficulty, s.name, s.license
            ORDER BY q.section, q.difficulty, total_questions DESC;
            """
        )
        conn.execute("COMMIT;")
        print("Migration complete.")
    except Exception:
        conn.execute("ROLLBACK;")
        raise
    finally:
        conn.execute("PRAGMA foreign_keys = ON;")


def main() -> None:
    assert DB_PATH.exists(), f"Database not found at {DB_PATH}"
    assert len(PASSAGES) == 9, f"Expected 9 passages, got {len(PASSAGES)}"
    assert len(READING_QUESTIONS) == 45, f"Expected 45 reading Qs, got {len(READING_QUESTIONS)}"
    assert len(STRUCTURE_QUESTIONS) == 26, f"Expected 26 structure Qs, got {len(STRUCTURE_QUESTIONS)}"

    conn = sqlite3.connect(str(DB_PATH))
    migrate_questions_table_for_5_options(conn)

    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("BEGIN;")
    try:
        # 1. Upsert source attribution
        conn.execute(
            """
            INSERT INTO sources (id, name, repo_id, url, license, use_case, item_count)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              repo_id = excluded.repo_id,
              url = excluded.url,
              license = excluded.license,
              use_case = excluded.use_case,
              item_count = excluded.item_count;
            """,
            SOURCE_META,
        )

        # 2. Upsert 9 passages
        new_dict_entries = []
        for p in PASSAGES:
            word_count = sum(len(para.split()) for para in p["paragraphs"])
            conn.execute(
                """
                INSERT INTO passages (id, title, topic, difficulty, source_id, paragraphs_json, glossary_json, word_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  title = excluded.title,
                  topic = excluded.topic,
                  difficulty = excluded.difficulty,
                  source_id = excluded.source_id,
                  paragraphs_json = excluded.paragraphs_json,
                  glossary_json = excluded.glossary_json,
                  word_count = excluded.word_count;
                """,
                (
                    p["id"],
                    p["title"],
                    p["topic"],
                    p["difficulty"],
                    SOURCE_ID,
                    json.dumps(p["paragraphs"], ensure_ascii=False),
                    json.dumps(p["glossary"], ensure_ascii=False),
                    word_count,
                ),
            )
            for item in p["glossary"]:
                new_dict_entries.append((item["w"].strip().lower(), item["m"].strip(), "Reading"))

        # 3. Upsert 45 reading questions
        for q in READING_QUESTIONS:
            conn.execute(
                """
                INSERT INTO questions
                  (id, section, pattern_tag, difficulty, source_id, passage_id, track_id,
                   prompt, options_json, answer, translation, quick_note, vocab_json)
                VALUES (?, 'reading', ?, 'hard', ?, ?, NULL, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  pattern_tag = excluded.pattern_tag,
                  difficulty = excluded.difficulty,
                  source_id = excluded.source_id,
                  passage_id = excluded.passage_id,
                  prompt = excluded.prompt,
                  options_json = excluded.options_json,
                  answer = excluded.answer,
                  translation = excluded.translation,
                  quick_note = excluded.quick_note,
                  vocab_json = excluded.vocab_json;
                """,
                (
                    q["id"],
                    q["pattern_tag"],
                    SOURCE_ID,
                    q["passage_id"],
                    q["prompt"],
                    json.dumps(q["options"], ensure_ascii=False),
                    q["answer"],
                    q["translation"],
                    q["quick_note"],
                    json.dumps(q["vocab"], ensure_ascii=False),
                ),
            )
            for item in q["vocab"]:
                new_dict_entries.append((item["w"].strip().lower(), item["m"].strip(), "Reading"))

        # 4. Upsert 26 structure questions
        for q in STRUCTURE_QUESTIONS:
            conn.execute(
                """
                INSERT INTO questions
                  (id, section, pattern_tag, difficulty, source_id, passage_id, track_id,
                   prompt, options_json, answer, translation, quick_note, vocab_json)
                VALUES (?, 'structure', ?, 'hard', ?, NULL, NULL, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  pattern_tag = excluded.pattern_tag,
                  difficulty = excluded.difficulty,
                  source_id = excluded.source_id,
                  prompt = excluded.prompt,
                  options_json = excluded.options_json,
                  answer = excluded.answer,
                  translation = excluded.translation,
                  quick_note = excluded.quick_note,
                  vocab_json = excluded.vocab_json;
                """,
                (
                    q["id"],
                    q["pattern_tag"],
                    SOURCE_ID,
                    q["prompt"],
                    json.dumps(q["options"], ensure_ascii=False),
                    q["answer"],
                    q["translation"],
                    q["quick_note"],
                    json.dumps(q["vocab"], ensure_ascii=False),
                ),
            )
            for item in q["vocab"]:
                new_dict_entries.append((item["w"].strip().lower(), item["m"].strip(), "Structure"))

        # 5. Insert new single/short academic vocabulary into global dictionary (without overwriting existing curated definitions)
        added_words = 0
        for w, m, cat in new_dict_entries:
            if not w or len(w) > 36:
                continue
            cur = conn.execute(
                "INSERT OR IGNORE INTO dictionary (word, meaning, category, source_id) VALUES (?, ?, ?, ?)",
                (w, m, cat, SOURCE_ID),
            )
            if cur.rowcount > 0:
                added_words += 1

        conn.execute("COMMIT;")
        conn.execute("VACUUM;")
        print(f"Successfully upserted 9 passages, 45 Reading Qs, 26 Structure Qs, and {added_words} new dictionary words.")
    except Exception:
        conn.execute("ROLLBACK;")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
