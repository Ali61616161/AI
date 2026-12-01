#!/usr/bin/env python3
"""Mağaza sayfası metinlerini 16 dilde üretir ve karakter sınırlarını doğrular.
Çıktı: store/app-store/<locale>/*.txt ve store/google-play/<locale>/*.txt
(EAS Metadata / fastlane deliver / supply ile yüklenebilir biçim).
Kullanım: python3 store/build-metadata.py
"""
import os

LIMITS = {"name": 30, "subtitle": 30, "keywords": 100, "promotional_text": 170, "short_description": 80, "description": 4000}

L = {
"en": dict(asc="en-US", play="en-US",
 subtitle="AI trip planner & translator",
 keywords="travel,trip planner,itinerary,ai,translator,visa,passport,schengen,city guide,offline",
 promo="Upload your tickets and Yola plans every day around them — then replans in a tap when it rains or your train is late.",
 short="AI trip planner: day-by-day plans, live translation, offline mode and more.",
 bullets=["Upload tickets and hotel bookings — AI reads them and builds your trip", "Day-by-day plans for your budget and travel companions", "\"Change the plan\": rain, delays or tiredness? Replan the rest of the day in seconds", "Places verified on Google, open-now spots, weather and hotel ideas", "Live two-way conversation translation, text and menu photos", "Works offline: plan, tickets and emergency phrases on your phone", "Expenses and bill splitting, smart packing list, visa info, jet lag plan", "Trip report with ratings and a shareable card", "Optional social mode: meet travelers in public places, safely"],
 intro="Yola is your AI travel companion. It plans your trip around your real bookings, adapts in the moment and helps you understand and be understood anywhere.",
 plans="Yola is free. Some features (AI planning, translation, place search) have daily or weekly limits to keep the service fast."),
"tr": dict(asc="tr", play="tr-TR",
 subtitle="AI seyahat planı ve çeviri",
 keywords="seyahat,gezi planı,rota,yapay zeka,çeviri,vize,pasaport,schengen,tatil,şehir rehberi",
 promo="Biletlerini yükle, Yola her günü onların etrafında planlasın — yağmur yağınca veya tren gecikince tek dokunuşla yeniden planlasın.",
 short="AI seyahat asistanı: gün gün plan, canlı çeviri, çevrimdışı mod ve daha fazlası.",
 bullets=["Bilet ve otel rezervasyonlarını yükle — AI okur ve seyahatini kurar", "Bütçene ve yol arkadaşlarına göre gün gün plan", "\"Planı Değiştir\": yağmur, rötar, yorgunluk mu? Günün kalanını saniyeler içinde yeniden planla", "Google'da doğrulanmış mekanlar, şu an açık yerler, hava durumu ve otel önerileri", "Canlı iki yönlü konuşma çevirisi, metin ve menü fotoğrafı çevirisi", "Çevrimdışı çalışır: plan, biletler ve acil durum cümleleri telefonunda", "Harcama ve hesap bölüşme, akıllı bavul listesi, vize bilgisi, jet lag planı", "Puanlı seyahat raporu ve paylaşılabilir kart", "İsteğe bağlı sosyal mod: gezginlerle güvenle, halka açık yerlerde buluş"],
 intro="Yola, yapay zeka destekli seyahat arkadaşın. Seyahatini gerçek rezervasyonlarının etrafında planlar, anında uyum sağlar ve her yerde anlaşmana yardım eder.",
 plans="Yola ücretsiz. Hizmetin hızlı kalması için bazı özelliklerin (yapay zekâ planı, çeviri, yer arama) günlük veya haftalık sınırı var."),
"es": dict(asc="es-ES", play="es-ES",
 subtitle="Planificador de viajes con IA",
 keywords="viaje,planificador,itinerario,ia,traductor,visado,pasaporte,schengen,vacaciones,guía",
 promo="Sube tus billetes y Yola planifica cada día a su alrededor; y si llueve o tu tren se retrasa, replanifica en un toque.",
 short="Planificador de viajes con IA: plan diario, traducción en vivo y modo offline.",
 bullets=["Sube billetes y reservas de hotel: la IA los lee y crea tu viaje", "Planes día a día según tu presupuesto y acompañantes", "\"Cambiar el plan\": ¿lluvia, retrasos o cansancio? Replanifica el resto del día en segundos", "Lugares verificados en Google, abiertos ahora, tiempo e ideas de hotel", "Traducción de conversaciones en vivo, texto y fotos de menús", "Funciona sin conexión: plan, billetes y frases de emergencia en tu móvil", "Gastos y cuentas compartidas, lista de equipaje, visados y plan contra el jet lag", "Informe del viaje con valoraciones y tarjeta para compartir", "Modo social opcional: conoce viajeros en lugares públicos, con seguridad"],
 intro="Yola es tu compañero de viaje con IA. Planifica en torno a tus reservas reales, se adapta al momento y te ayuda a entender y hacerte entender en cualquier lugar.",
 plans="Yola es gratis. Algunas funciones (planificación con IA, traducción, búsqueda de lugares) tienen límites diarios o semanales para que el servicio sea rápido."),
"fr": dict(asc="fr-FR", play="fr-FR",
 subtitle="Planificateur de voyage IA",
 keywords="voyage,itinéraire,planificateur,ia,traducteur,visa,passeport,schengen,escapade,vacances,guide",
 promo="Importez vos billets : Yola planifie chaque jour autour d’eux, et replanifie en un geste s’il pleut ou si votre train a du retard.",
 short="Voyage avec l’IA : plan jour par jour, traduction en direct, mode hors ligne.",
 bullets=["Importez billets et réservations d’hôtel : l’IA les lit et crée votre voyage", "Plans jour par jour selon votre budget et vos compagnons", "« Changer le plan » : pluie, retard ou fatigue ? Replanifiez la fin de journée en quelques secondes", "Lieux vérifiés sur Google, ouverts maintenant, météo et idées d’hôtels", "Traduction de conversation en direct, texte et photos de menus", "Fonctionne hors ligne : plan, billets et phrases d’urgence sur votre téléphone", "Dépenses et partage des frais, liste de valise, visas, plan décalage horaire", "Bilan du voyage avec notes et carte à partager", "Mode social facultatif : rencontrez des voyageurs dans des lieux publics, en sécurité"],
 intro="Yola est votre compagnon de voyage IA. Il planifie autour de vos vraies réservations, s’adapte sur le moment et vous aide à comprendre et à vous faire comprendre partout.",
 plans="Yola est gratuit. Certaines fonctions (planification IA, traduction, recherche de lieux) ont des limites quotidiennes ou hebdomadaires pour garder le service rapide."),
"de": dict(asc="de-DE", play="de-DE",
 subtitle="KI-Reiseplaner & Übersetzer",
 keywords="reise,reiseplaner,route,ki,übersetzer,visum,reisepass,schengen,kurztrip,urlaub,stadtführer",
 promo="Lade deine Tickets hoch, und Yola plant jeden Tag drumherum – und plant mit einem Tipp neu, wenn es regnet oder der Zug Verspätung hat.",
 short="KI-Reiseplaner: Tagespläne, Live-Übersetzung, Offline-Modus und mehr.",
 bullets=["Tickets und Hotelbuchungen hochladen – die KI liest sie und baut deine Reise", "Tagespläne passend zu Budget und Mitreisenden", "„Plan ändern“: Regen, Verspätung oder müde? Den Rest des Tages in Sekunden neu planen", "Bei Google geprüfte Orte, jetzt geöffnet, Wetter und Hotelideen", "Live-Gesprächsübersetzung, Text und Fotos von Speisekarten", "Funktioniert offline: Plan, Tickets und Notfallsätze auf dem Handy", "Ausgaben und Kostenteilung, smarte Packliste, Visuminfo, Jetlag-Plan", "Reisebericht mit Bewertungen und teilbarer Karte", "Optionaler Social-Modus: Reisende sicher an öffentlichen Orten treffen"],
 intro="Yola ist dein KI-Reisebegleiter. Es plant rund um deine echten Buchungen, passt sich spontan an und hilft dir, überall zu verstehen und verstanden zu werden.",
 plans="Yola ist kostenlos. Einige Funktionen (KI-Planung, Übersetzung, Ortssuche) haben Tages- oder Wochenlimits, damit der Dienst schnell bleibt."),
"it": dict(asc="it", play="it-IT",
 subtitle="Pianificatore di viaggi con IA",
 keywords="viaggio,itinerario,pianificatore,ia,traduttore,visto,passaporto,schengen,gita,vacanze,guida",
 promo="Carica i biglietti e Yola pianifica ogni giorno attorno a loro; se piove o il treno è in ritardo, ripianifica con un tocco.",
 short="Pianificatore di viaggi con IA: piano giornaliero, traduzione live e offline.",
 bullets=["Carica biglietti e prenotazioni: l’IA li legge e crea il tuo viaggio", "Piani giorno per giorno in base a budget e compagni di viaggio", "\"Cambia piano\": pioggia, ritardi o stanchezza? Ripianifica il resto della giornata in pochi secondi", "Luoghi verificati su Google, aperti ora, meteo e idee per l’hotel", "Traduzione live delle conversazioni, testo e foto dei menu", "Funziona offline: piano, biglietti e frasi di emergenza sul telefono", "Spese e conti divisi, valigia intelligente, info visti, piano jet lag", "Resoconto del viaggio con valutazioni e scheda da condividere", "Modalità social facoltativa: incontra viaggiatori in luoghi pubblici, in sicurezza"],
 intro="Yola è il tuo compagno di viaggio con IA. Pianifica attorno alle tue prenotazioni reali, si adatta al momento e ti aiuta a capire e farti capire ovunque.",
 plans="Yola è gratuita. Alcune funzioni (pianificazione con IA, traduzione, ricerca di luoghi) hanno limiti giornalieri o settimanali per mantenere il servizio veloce."),
"ru": dict(asc="ru", play="ru-RU",
 subtitle="ИИ-планировщик поездок",
 keywords="путешествия,маршрут,планировщик,ии,переводчик,виза,паспорт,шенген,поездка,отпуск,гид",
 promo="Загрузите билеты — Yola распланирует каждый день вокруг них и мгновенно перестроит план, если пошёл дождь или задержали поезд.",
 short="ИИ-планировщик поездок: план по дням, живой перевод и офлайн-режим.",
 bullets=["Загрузите билеты и брони отелей — ИИ прочитает их и соберёт поездку", "План по дням с учётом бюджета и попутчиков", "«Изменить план»: дождь, задержка или усталость? Новый план на остаток дня за секунды", "Проверенные в Google места, открытые сейчас заведения, погода и отели", "Живой перевод разговора в обе стороны, текста и фото меню", "Работает офлайн: план, билеты и экстренные фразы в телефоне", "Расходы и деление счёта, умный список вещей, визы, план против джетлага", "Итоги поездки с оценками и карточкой для публикации", "Необязательный социальный режим: безопасные встречи с путешественниками в людных местах"],
 intro="Yola — ваш ИИ-спутник в путешествиях. Он планирует поездку вокруг реальных броней, подстраивается на ходу и помогает понимать и быть понятым где угодно.",
 plans="Yola бесплатна. У некоторых функций (ИИ-планирование, перевод, поиск мест) есть дневные или недельные лимиты, чтобы сервис работал быстро."),
"ar": dict(asc="ar-SA", play="ar",
 subtitle="مخطط رحلات ومترجم بالذكاء",
 keywords="سفر,رحلة,مخطط رحلات,ذكاء اصطناعي,مترجم,تأشيرة,جواز سفر,شنغن,رحلات قريبة,عطلة",
 promo="ارفع تذاكرك ليخطط Yola كل يوم حولها، ويعيد التخطيط بلمسة إذا أمطرت أو تأخر قطارك.",
 short="مخطط رحلات بالذكاء الاصطناعي: خطة يومية وترجمة فورية ووضع دون اتصال.",
 bullets=["ارفع التذاكر وحجوزات الفنادق، ويقرؤها الذكاء الاصطناعي ويبني رحلتك", "خطط يومية حسب ميزانيتك ورفاق سفرك", "«غيّر الخطة»: مطر أو تأخير أو تعب؟ أعد تخطيط بقية اليوم في ثوانٍ", "أماكن موثّقة على Google ومفتوحة الآن، والطقس واقتراحات الفنادق", "ترجمة محادثات فورية في الاتجاهين، وترجمة النصوص وصور قوائم الطعام", "يعمل دون اتصال: الخطة والتذاكر وعبارات الطوارئ على هاتفك", "المصاريف وتقسيم الحساب، وقائمة حقيبة ذكية، ومعلومات التأشيرة، وخطة فرق التوقيت", "تقرير رحلة بالتقييمات وبطاقة للمشاركة", "وضع اجتماعي اختياري: التقِ بالمسافرين بأمان في الأماكن العامة"],
 intro="Yola رفيقك في السفر بالذكاء الاصطناعي. يخطط رحلتك حول حجوزاتك الحقيقية، ويتكيّف في اللحظة، ويساعدك على الفهم والتفاهم في أي مكان.",
 plans="Yola مجاني. بعض الميزات (التخطيط بالذكاء الاصطناعي، الترجمة، البحث عن الأماكن) لها حدود يومية أو أسبوعية للحفاظ على سرعة الخدمة."),
"zh": dict(asc="zh-Hans", play="zh-CN",
 subtitle="AI 旅行规划与翻译",
 keywords="旅行,行程规划,攻略,人工智能,翻译,签证,护照,申根,周边游,度假,城市指南,离线",
 promo="上传机票，Yola 围绕它规划每一天；下雨或火车晚点时，一键重新规划。",
 short="AI 旅行规划：每日行程、实时翻译、离线模式等。",
 bullets=["上传机票和酒店预订，AI 自动识别并生成行程", "根据预算和同行人规划每日行程", "「调整计划」：下雨、延误或疲惫？几秒钟重新规划当天剩余行程", "经 Google 验证的地点、正在营业的店铺、天气和酒店推荐", "实时双向对话翻译、文本和菜单照片翻译", "离线可用：行程、票据和紧急用语都在手机上", "记账与分摊、智能行李清单、签证信息、倒时差计划", "带评分的旅行报告和可分享卡片", "可选社交模式：在公共场所安全结识旅伴"],
 intro="Yola 是你的 AI 旅行伙伴。它围绕你的真实预订规划行程，随时调整，并帮助你在任何地方沟通无碍。",
 plans="Yola 免费。为保持服务流畅，部分功能（AI 规划、翻译、地点搜索）有每日或每周次数限制。"),
"pt": dict(asc="pt-BR", play="pt-BR",
 subtitle="Planejador de viagens com IA",
 keywords="viagem,roteiro,planejador,ia,tradutor,visto,passaporte,schengen,férias,guia,offline",
 promo="Envie suas passagens e o Yola planeja cada dia em volta delas — e replaneja com um toque se chover ou o trem atrasar.",
 short="Planejador de viagens com IA: roteiro diário, tradução ao vivo e modo offline.",
 bullets=["Envie passagens e reservas de hotel — a IA lê tudo e monta sua viagem", "Roteiros dia a dia para o seu orçamento e seus acompanhantes", "\"Mudar o plano\": chuva, atrasos ou cansaço? Replaneje o resto do dia em segundos", "Lugares verificados no Google, abertos agora, clima e ideias de hotel", "Tradução de conversas ao vivo, de texto e de fotos de cardápios", "Funciona offline: roteiro, passagens e frases de emergência no celular", "Despesas e divisão de contas, mala inteligente, vistos e plano contra o jet lag", "Relatório da viagem com avaliações e cartão para compartilhar", "Modo social opcional: conheça viajantes em lugares públicos, com segurança"],
 intro="O Yola é seu companheiro de viagem com IA. Ele planeja em torno das suas reservas reais, se adapta na hora e ajuda você a entender e ser entendido em qualquer lugar.",
 plans="O Yola é gratuito. Alguns recursos (planejamento com IA, tradução, busca de lugares) têm limites diários ou semanais para manter o serviço rápido."),
"ja": dict(asc="ja", play="ja-JP",
 subtitle="AI旅行プランナー＆翻訳",
 keywords="旅行,旅程,プランナー,AI,翻訳,ビザ,パスポート,シェンゲン,小旅行,休暇,ガイド,オフライン",
 promo="チケットをアップロードすると、Yolaがそれに合わせて毎日を計画。雨や電車の遅れも、ワンタップで再計画。",
 short="AI旅行プランナー：日ごとのプラン、リアルタイム翻訳、オフライン対応。",
 bullets=["チケットやホテルの予約をアップロード — AIが読み取って旅を作成", "予算や同行者に合わせた日ごとのプラン", "「プランを変更」：雨、遅延、疲れ？ 一日の残りを数秒で再計画", "Googleで確認済みのスポット、営業中の場所、天気、ホテルの提案", "会話のリアルタイム翻訳、テキストやメニュー写真の翻訳", "オフラインでも使える：プラン、チケット、緊急フレーズ", "支出の記録と割り勘、スマートな持ち物リスト、ビザ情報、時差ぼけ対策", "評価付きの旅行レポートとシェアできるカード", "任意のソーシャルモード：公共の場所で安全に旅行者と出会う"],
 intro="YolaはAIの旅の相棒です。実際の予約に合わせて旅を計画し、その場で柔軟に対応し、世界中で言葉の壁を越えるお手伝いをします。",
 plans="Yola は無料です。サービスを快適に保つため、一部の機能（AI プラン作成、翻訳、スポット検索）には1日または1週間の上限があります。"),
"ko": dict(asc="ko", play="ko-KR",
 subtitle="AI 여행 플래너 & 번역",
 keywords="여행,일정,플래너,AI,번역,비자,여권,솅겐,당일치기,휴가,가이드,오프라인",
 promo="티켓을 올리면 Yola가 그에 맞춰 매일을 계획해요. 비가 오거나 기차가 늦어도 한 번의 탭으로 다시 짜 드려요.",
 short="AI 여행 플래너: 일별 계획, 실시간 번역, 오프라인 모드까지.",
 bullets=["티켓과 호텔 예약을 올리면 AI가 읽고 여행을 만들어 줘요", "예산과 동행에 맞춘 일별 계획", "\"계획 바꾸기\": 비, 지연, 피로? 남은 하루를 몇 초 만에 다시 짜요", "구글에서 확인된 장소, 지금 영업 중인 곳, 날씨와 호텔 추천", "실시간 대화 번역, 텍스트와 메뉴판 사진 번역", "오프라인에서도 작동: 계획, 티켓, 긴급 표현", "지출 기록과 정산, 스마트 짐 목록, 비자 정보, 시차 적응 계획", "평가가 담긴 여행 리포트와 공유 카드", "선택형 소셜 모드: 공공장소에서 안전하게 여행자 만나기"],
 intro="Yola는 AI 여행 동반자예요. 실제 예약에 맞춰 여행을 계획하고, 그때그때 유연하게 바꾸고, 어디서든 소통할 수 있게 도와줘요.",
 plans="Yola는 무료예요. 서비스를 빠르게 유지하기 위해 일부 기능(AI 계획, 번역, 장소 검색)에는 일일 또는 주간 한도가 있어요."),
"nl": dict(asc="nl-NL", play="nl-NL",
 subtitle="AI-reisplanner & vertaler",
 keywords="reis,reisplanner,route,ai,vertaler,visum,paspoort,schengen,uitstapje,vakantie,stadsgids,offline",
 promo="Upload je tickets en Yola plant elke dag eromheen — en plant met één tik opnieuw als het regent of je trein te laat is.",
 short="AI-reisplanner: dagplannen, live vertalen, offlinemodus en meer.",
 bullets=["Upload tickets en hotelboekingen — AI leest ze en bouwt je reis", "Dagplannen voor je budget en reisgezelschap", "\"Plan wijzigen\": regen, vertraging of moe? Plan de rest van de dag in seconden opnieuw", "Op Google geverifieerde plekken, nu geopend, weer en hotelideeën", "Live gespreksvertaling, tekst en foto's van menukaarten", "Werkt offline: plan, tickets en noodzinnen op je telefoon", "Uitgaven en kosten delen, slimme paklijst, visuminfo, jetlagplan", "Reisverslag met beoordelingen en een deelbare kaart", "Optionele sociale modus: ontmoet reizigers veilig op openbare plekken"],
 intro="Yola is je AI-reisgenoot. Het plant rond je echte boekingen, past zich ter plekke aan en helpt je overal te begrijpen en begrepen te worden.",
 plans="Yola is gratis. Sommige functies (AI-planning, vertaling, plekken zoeken) hebben dag- of weeklimieten zodat de dienst snel blijft."),
"pl": dict(asc="pl", play="pl-PL",
 subtitle="Planer podróży z AI i tłumacz",
 keywords="podróż,planer,trasa,ai,tłumacz,wiza,paszport,schengen,wypad,wakacje,przewodnik,offline",
 promo="Wgraj bilety, a Yola zaplanuje każdy dzień wokół nich — i jednym dotknięciem przeplanuje, gdy popada lub pociąg się spóźni.",
 short="Planer podróży z AI: plan dzień po dniu, tłumaczenie na żywo, tryb offline.",
 bullets=["Wgraj bilety i rezerwacje hoteli — AI je odczyta i zbuduje podróż", "Plany dzień po dniu dla twojego budżetu i towarzyszy", "„Zmień plan”: deszcz, opóźnienie lub zmęczenie? Przeplanuj resztę dnia w kilka sekund", "Miejsca zweryfikowane w Google, otwarte teraz, pogoda i pomysły na hotel", "Tłumaczenie rozmów na żywo, tekstu i zdjęć menu", "Działa offline: plan, bilety i zwroty alarmowe w telefonie", "Wydatki i dzielenie rachunków, inteligentna lista pakowania, informacje o wizach, plan na jet lag", "Raport z podróży z ocenami i kartą do udostępnienia", "Opcjonalny tryb społecznościowy: poznawaj podróżników w miejscach publicznych, bezpiecznie"],
 intro="Yola to twój towarzysz podróży z AI. Planuje wokół twoich prawdziwych rezerwacji, dostosowuje się na bieżąco i pomaga rozumieć i być rozumianym wszędzie.",
 plans="Yola jest darmowa. Niektóre funkcje (planowanie z AI, tłumaczenie, wyszukiwanie miejsc) mają limity dzienne lub tygodniowe, aby usługa działała szybko."),
"hi": dict(asc="hi", play="hi-IN",
 subtitle="AI यात्रा योजनाकार और अनुवादक",
 keywords="यात्रा,योजना,रूट,एआई,अनुवाद,वीज़ा,पासपोर्ट,शेंगेन,छोटी यात्रा,छुट्टी,गाइड,ऑफ़लाइन",
 promo="अपने टिकट अपलोड करें, Yola उनके आसपास हर दिन की योजना बनाता है — और बारिश या ट्रेन लेट होने पर एक टैप में दोबारा योजना बना देता है।",
 short="AI यात्रा योजनाकार: दिन-दर-दिन योजना, लाइव अनुवाद, ऑफ़लाइन मोड और बहुत कुछ।",
 bullets=["टिकट और होटल बुकिंग अपलोड करें — AI उन्हें पढ़कर आपकी यात्रा बनाता है", "आपके बजट और सहयात्रियों के अनुसार दिन-दर-दिन योजना", "\"योजना बदलें\": बारिश, देरी या थकान? दिन का बाकी हिस्सा सेकंड में दोबारा बनाएँ", "Google पर सत्यापित जगहें, अभी खुली जगहें, मौसम और होटल के सुझाव", "लाइव बातचीत का अनुवाद, टेक्स्ट और मेन्यू की फ़ोटो", "ऑफ़लाइन चलता है: योजना, टिकट और आपातकालीन वाक्यांश फ़ोन पर", "खर्च और बिल बाँटना, स्मार्ट पैकिंग सूची, वीज़ा जानकारी, जेट लैग योजना", "रेटिंग के साथ यात्रा रिपोर्ट और साझा करने योग्य कार्ड", "वैकल्पिक सोशल मोड: सार्वजनिक जगहों पर यात्रियों से सुरक्षित मिलें"],
 intro="Yola आपका AI यात्रा साथी है। यह आपकी असली बुकिंग के आसपास यात्रा की योजना बनाता है, मौके पर ढल जाता है और हर जगह समझने व समझे जाने में मदद करता है।",
 plans="Yola मुफ़्त है। सेवा को तेज़ रखने के लिए कुछ सुविधाओं (AI योजना, अनुवाद, जगह खोज) की दैनिक या साप्ताहिक सीमा है।"),
"id": dict(asc="id", play="id",
 subtitle="Perencana perjalanan AI",
 keywords="perjalanan,rencana,rute,ai,penerjemah,visa,paspor,schengen,wisata singkat,liburan,panduan,offline",
 promo="Unggah tiketmu dan Yola merencanakan setiap hari di sekitarnya — lalu menyusun ulang dengan satu ketukan jika hujan atau kereta terlambat.",
 short="Perencana perjalanan AI: rencana harian, terjemahan langsung, mode offline.",
 bullets=["Unggah tiket dan pemesanan hotel — AI membacanya dan menyusun perjalananmu", "Rencana harian sesuai anggaran dan teman perjalananmu", "\"Ubah rencana\": hujan, penundaan, atau lelah? Susun ulang sisa hari dalam hitungan detik", "Tempat terverifikasi di Google, buka sekarang, cuaca, dan ide hotel", "Terjemahan percakapan langsung, teks, dan foto menu", "Berfungsi offline: rencana, tiket, dan frasa darurat di ponsel", "Pengeluaran dan patungan, daftar bawaan pintar, info visa, rencana jet lag", "Laporan perjalanan dengan penilaian dan kartu yang bisa dibagikan", "Mode sosial opsional: temui pelancong di tempat umum dengan aman"],
 intro="Yola adalah teman perjalanan AI-mu. Ia merencanakan perjalanan di sekitar pemesanan nyatamu, menyesuaikan diri saat itu juga, dan membantumu memahami serta dipahami di mana saja.",
 plans="Yola gratis. Beberapa fitur (perencanaan AI, terjemahan, pencarian tempat) punya batas harian atau mingguan agar layanan tetap cepat."),
}
# Seyahat dışı (Şehrim) ve pasaport/geçmiş bölümleri; uygulamadaki özellik adlarıyla aynı.
EXTRA = {
"en": dict(
 city_head="Not traveling? Yola works in your own city too:",
 city=["My City: plans for tonight and the weekend with real, open places near you"],
 docs_head="Your passport and travel history:",
 docs=["My passport: see where your passport and extra visas (Schengen, US, UK and more) let you go", "Countries I've visited: your share of the world and each continent, countries, cities and badges", "Schengen 90/180 calculator and passport and visa expiry reminders"],
 ads="The free version shows ads; Pro is ad-free."),
"tr": dict(
 city_head="Seyahatte değil misin? Yola kendi şehrinde de çalışır:",
 city=["Şehrim: yakınındaki gerçek ve açık mekanlarla bu akşam ve hafta sonu planı"],
 docs_head="Pasaportun ve seyahat geçmişin:",
 docs=["Pasaportum: pasaportun ve ek vizelerinle (Schengen, ABD, İngiltere ve daha fazlası) nerelere gidebileceğini gör", "Gezdiğim ülkeler: dünyanın ve her kıtanın yüzde kaçını gezdiğin, ülke ve şehir sayın, rozetlerin", "Schengen 90/180 hesaplayıcı, pasaport ve vize son kullanma hatırlatıcıları"],
 ads="Ücretsiz sürümde reklam gösterilir; Pro reklamsızdır."),
"es": dict(
 city_head="¿No estás de viaje? Yola también funciona en tu ciudad:",
 city=["Mi ciudad: planes para esta noche y el fin de semana con lugares reales y abiertos cerca de ti"],
 docs_head="Tu pasaporte y tu historial de viajes:",
 docs=["Mi pasaporte: descubre adónde puedes ir con tu pasaporte y tus visados (Schengen, EE. UU., Reino Unido y más)", "Países que he visitado: qué parte del mundo y de cada continente conoces, países, ciudades e insignias", "Calculadora Schengen 90/180 y recordatorios de caducidad de pasaporte y visados"],
 ads="La versión gratuita muestra anuncios; Pro no tiene anuncios."),
"fr": dict(
 city_head="Pas en voyage ? Yola fonctionne aussi dans votre ville :",
 city=["Ma ville : un plan pour ce soir et le week-end avec de vrais lieux ouverts près de vous"],
 docs_head="Votre passeport et votre historique de voyage :",
 docs=["Mon passeport : découvrez où votre passeport et vos visas (Schengen, États-Unis, Royaume-Uni et plus) vous permettent d’aller", "Pays que j’ai visités : votre part du monde et de chaque continent, pays, villes et badges", "Calculateur Schengen 90/180 et rappels d’expiration du passeport et des visas"],
 ads="La version gratuite affiche des publicités ; Pro est sans publicité."),
"de": dict(
 city_head="Nicht auf Reisen? Yola funktioniert auch in deiner Stadt:",
 city=["Meine Stadt: Pläne für heute Abend und das Wochenende mit echten, geöffneten Orten in deiner Nähe"],
 docs_head="Dein Pass und deine Reisegeschichte:",
 docs=["Mein Pass: Sieh, wohin dich dein Pass und deine Visa (Schengen, USA, UK und mehr) bringen", "Meine besuchten Länder: dein Anteil an der Welt und jedem Kontinent, Länder, Städte und Abzeichen", "Schengen-Rechner 90/180 und Erinnerungen an ablaufende Pässe und Visa"],
 ads="Die kostenlose Version zeigt Werbung; Pro ist werbefrei."),
"it": dict(
 city_head="Non sei in viaggio? Yola funziona anche nella tua città:",
 city=["La mia città: piani per stasera e il weekend con luoghi reali e aperti vicino a te"],
 docs_head="Il tuo passaporto e la tua storia di viaggio:",
 docs=["Il mio passaporto: scopri dove puoi andare con il tuo passaporto e i tuoi visti (Schengen, USA, Regno Unito e altri)", "Paesi che ho visitato: quanta parte del mondo e di ogni continente hai visto, paesi, città e badge", "Calcolatore Schengen 90/180 e promemoria di scadenza di passaporto e visti"],
 ads="La versione gratuita mostra annunci; Pro è senza pubblicità."),
"ru": dict(
 city_head="Не в поездке? Yola работает и в вашем городе:",
 city=["Мой город: план на вечер и выходные с реальными открытыми местами рядом"],
 docs_head="Ваш паспорт и история путешествий:",
 docs=["Мой паспорт: куда можно поехать с вашим паспортом и визами (Шенген, США, Великобритания и другие)", "Посещённые страны: какая часть мира и каждого континента пройдена, страны, города и значки", "Шенгенский калькулятор 90/180 и напоминания об окончании срока паспорта и виз"],
 ads="В бесплатной версии показывается реклама; Pro без рекламы."),
"ar": dict(
 city_head="لست مسافرًا؟ يعمل Yola في مدينتك أيضًا:",
 city=["مدينتي: خطة لهذه الليلة وعطلة نهاية الأسبوع بأماكن حقيقية ومفتوحة قريبة منك"],
 docs_head="جواز سفرك وسجل رحلاتك:",
 docs=["جواز سفري: اعرف إلى أين يأخذك جوازك وتأشيراتك (شنغن والولايات المتحدة والمملكة المتحدة وغيرها)", "البلدان التي زرتها: نسبة ما زرته من العالم ومن كل قارة، والبلدان والمدن والشارات", "حاسبة شنغن 90/180 وتذكيرات انتهاء صلاحية الجواز والتأشيرات"],
 ads="تعرض النسخة المجانية إعلانات؛ أما Pro فبلا إعلانات."),
"zh": dict(
 city_head="不在旅行？Yola 在你的城市同样好用：",
 city=["我的城市：用附近真实营业的地点安排今晚和周末"],
 docs_head="你的护照与旅行足迹：",
 docs=["我的护照：看看你的护照和额外签证（申根、美国、英国等）能去哪里", "我去过的国家：你走过世界和各大洲的百分比、国家和城市数量以及徽章", "申根 90/180 计算器，以及护照和签证到期提醒"],
 ads="免费版含广告；Pro 无广告。"),
"pt": dict(
 city_head="Não está viajando? O Yola também funciona na sua cidade:",
 city=["Minha Cidade: planos para hoje à noite e o fim de semana com lugares reais e abertos perto de você"],
 docs_head="Seu passaporte e seu histórico de viagens:",
 docs=["Meu passaporte: veja aonde seu passaporte e seus vistos extras (Schengen, EUA, Reino Unido e mais) levam você", "Países que visitei: sua fatia do mundo e de cada continente, países, cidades e conquistas", "Calculadora Schengen 90/180 e lembretes de validade de passaporte e vistos"],
 ads="A versão gratuita mostra anúncios; o Pro não tem anúncios."),
"ja": dict(
 city_head="旅行中でなくても、Yolaは自分の街で使えます：",
 city=["マイシティ：近くの実在する営業中の場所で、今夜や週末のプランを作成"],
 docs_head="あなたのパスポートと旅の記録：",
 docs=["マイパスポート：パスポートと追加ビザ（シェンゲン、米国、英国など）で行ける国を確認", "訪れた国：世界と各大陸の踏破率、国・都市の数、バッジ", "シェンゲン90/180日計算機、パスポートとビザの期限リマインダー"],
 ads="無料版には広告が表示されます。Proは広告なしです。"),
"ko": dict(
 city_head="여행 중이 아니어도 Yola는 내 도시에서 쓸 수 있어요:",
 city=["나의 도시: 근처의 실제 영업 중인 장소로 오늘 밤과 주말 계획 만들기"],
 docs_head="내 여권과 여행 기록:",
 docs=["내 여권: 여권과 추가 비자(솅겐, 미국, 영국 등)로 갈 수 있는 곳 확인", "내가 방문한 나라: 세계와 대륙별 달성률, 국가·도시 수, 배지", "솅겐 90/180일 계산기, 여권·비자 만료 알림"],
 ads="무료 버전에는 광고가 표시돼요. Pro는 광고가 없어요."),
"nl": dict(
 city_head="Niet op reis? Yola werkt ook in je eigen stad:",
 city=["Mijn stad: plannen voor vanavond en het weekend met echte, geopende plekken bij jou in de buurt"],
 docs_head="Je paspoort en reisgeschiedenis:",
 docs=["Mijn paspoort: zie waar je paspoort en extra visa (Schengen, VS, VK en meer) je naartoe laten gaan", "Landen die ik heb bezocht: je deel van de wereld en elk continent, landen, steden en badges", "Schengen 90/180-calculator en herinneringen voor de vervaldatum van paspoort en visa"],
 ads="De gratis versie toont advertenties; Pro is advertentievrij."),
"pl": dict(
 city_head="Nie podróżujesz? Yola działa też w twoim mieście:",
 city=["Moje miasto: plany na dziś wieczór i weekend z prawdziwymi, otwartymi miejscami w pobliżu"],
 docs_head="Twój paszport i historia podróży:",
 docs=["Mój paszport: zobacz, dokąd zaprowadzą cię paszport i dodatkowe wizy (Schengen, USA, Wielka Brytania i inne)", "Odwiedzone kraje: twój udział w świecie i na każdym kontynencie, kraje, miasta i odznaki", "Kalkulator Schengen 90/180 oraz przypomnienia o ważności paszportu i wiz"],
 ads="Wersja darmowa pokazuje reklamy; Pro jest bez reklam."),
"hi": dict(
 city_head="यात्रा पर नहीं हैं? Yola आपके अपने शहर में भी काम करता है:",
 city=["मेरा शहर: आपके पास की असली, खुली जगहों के साथ आज रात और सप्ताहांत की योजना"],
 docs_head="आपका पासपोर्ट और यात्रा इतिहास:",
 docs=["मेरा पासपोर्ट: देखें कि आपका पासपोर्ट और अतिरिक्त वीज़ा (शेंगेन, अमेरिका, यूके और अन्य) आपको कहाँ ले जा सकते हैं", "जिन देशों में मैं गया: दुनिया और हर महाद्वीप का आपका हिस्सा, देश, शहर और बैज", "शेंगेन 90/180 कैलकुलेटर और पासपोर्ट व वीज़ा की समाप्ति के रिमाइंडर"],
 ads="मुफ़्त संस्करण में विज्ञापन दिखते हैं; Pro विज्ञापन-मुक्त है।"),
"id": dict(
 city_head="Sedang tidak bepergian? Yola juga bekerja di kotamu sendiri:",
 city=["Kotaku: rencana untuk malam ini dan akhir pekan dengan tempat nyata yang sedang buka di dekatmu"],
 docs_head="Paspor dan riwayat perjalananmu:",
 docs=["Paspor saya: lihat ke mana paspor dan visa tambahanmu (Schengen, AS, Inggris, dan lainnya) bisa membawamu", "Negara yang pernah kukunjungi: porsimu dari dunia dan setiap benua, negara, kota, dan lencana", "Kalkulator Schengen 90/180 serta pengingat masa berlaku paspor dan visa"],
 ads="Versi gratis menampilkan iklan; Pro bebas iklan."),
}

NAME = "Yola: AI Travel Planner"
# src/config/features.ts içindeki monetization ile aynı tutulmalı.
MONETIZATION = False
root = os.path.dirname(os.path.abspath(__file__))
problems = []
for lang, d in L.items():
    x = EXTRA[lang]
    bullets = lambda items: "\n".join(f"• {b}" for b in items)
    desc = "\n\n".join([
        d["intro"], bullets(d["bullets"]),
        x["city_head"] + "\n" + bullets(x["city"]),
        x["docs_head"] + "\n" + bullets(x["docs"]),
        # Ücretli plan ve reklamlar uygulamada kapalıyken (Features.monetization) reklam cümlesi eklenmez.
        d["plans"] + (" " + x["ads"] if MONETIZATION else ""),
    ])
    files = {
        f"app-store/{d['asc']}/name.txt": NAME,
        f"app-store/{d['asc']}/subtitle.txt": d["subtitle"],
        f"app-store/{d['asc']}/keywords.txt": d["keywords"],
        f"app-store/{d['asc']}/promotional_text.txt": d["promo"],
        f"app-store/{d['asc']}/description.txt": desc,
        f"app-store/{d['asc']}/release_notes.txt": d["intro"].split(".")[0] + ".",
        f"google-play/{d['play']}/title.txt": NAME,
        f"google-play/{d['play']}/short_description.txt": d["short"],
        f"google-play/{d['play']}/full_description.txt": desc,
    }
    checks = {"name": NAME, "subtitle": d["subtitle"], "keywords": d["keywords"], "promotional_text": d["promo"], "short_description": d["short"], "description": desc}
    for k, v in checks.items():
        if len(v) > LIMITS[k]:
            problems.append(f"{lang} {k}: {len(v)} > {LIMITS[k]}")
    for path, text in files.items():
        full = os.path.join(root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w") as f:
            f.write(text + "\n")
if problems:
    raise SystemExit("Karakter sınırı aşıldı:\n" + "\n".join(problems))
print(f"store metadata: {len(L)} dil, sınırlar uygun")
