/* ============================================================
   ميك أوردر — طبقة اللغة (عربي/إنجليزي). عربي هو الأصل.
   الترجمة على مستوى النص الكامل، وبعدها العبارات، وبعدها الكلمة.
   مفيش استبدال حرف جوه كلمة، فمفيش نص بيتلخبط.
   ============================================================ */
(function(){
'use strict';
var PHRASES = {"الخريطة مش بتحمل دلوقتي — الطلبات والوقت شغالين": "Map tiles are not loading — orders and timers keep running", "وصل في الوقت": "Arrived on time", "وصل الأوردر": "Order arrived", "تم التوصيل": "Delivered", "اتأخر": "Late by", "الأصناف": "Items", "دفعت": "Paid", "تخطي التقييم": "Skip rating", "دوس على النجمة وده يبعت التقييم على طول — التقييم بيغيّر ترتيب الدليفري.": "Tap a star and the rating is sent right away — ratings change the courier ranking.", "جديد وطموح": "New and eager", "متوسط في كل حاجة": "Average at everything", "طلب عادي": "Normal order", "طلب كبير": "Big order", "مستعجل": "Urgent", "طلب طارئ": "Emergency order", "سريع بس بيسقط حاجات": "Fast but drops things", "بطيء بس مبيغلطش": "Slow but never slips", "وقت مريح": "Relaxed timing", "دي محاكاة داخل لعبة — مفيش أكل بيتعمل ومفيش حد مستني الطلب ده فعلاً.": "This is a game simulation. No food is made and nobody is really waiting.", "مكسب اليوم:": "Today's profit:", "من الأصول": "from assets", "اختار كابتن ولا عميل": "Pick a captain or a customer", "أسرع قدام": "Fast on straights", "لـعربية": "to Car", "لـموتوسيكل": "to Motorcycle", "لـعجلة": "to Bicycle", "— مفيش طلبات ولا فلوس حقيقية": "— no real orders or money", "طلبك بالسعر اللي يناسبك": "Your delivery, at your price", "شركة التوصيل / أسطول": "Delivery company / fleet", "حساب عميل": "Customer account", "مطعمي / مشروعي": "My restaurant / business", "اكتب اسمك واختار دورك": "Type your name and pick your role", "كابتن توصيل": "Delivery captain", "تستلم الطلبات وتوصّلها": "Take orders and deliver them", "تطلب وتتابع وتدفع": "Order, track and pay", "مركبتك ولوحة رقمها": "Your vehicle and plate", "خفيفة · بطيئة": "Light · slow", "أسرع · ألفّ": "Faster · agile", "أسرع قدام · تقيلة في اللف": "Fast on straights · heavy in turns", "ابدأ اللعب": "Start playing", "رقم اللوحة اللي تعجبك": "Any plate number you like", "أفضل شيفت:": "Best shift:", "· التقييم": "· Rating", "مكافأة اليوم": "Daily bonus", "مهام اليوم": "Daily missions", "وضع التاجر (مطعم أو متجر بيديره اللاعب) — في النسخة الجاية": "Merchant mode (a shop the player runs) — next version", "الجراج والترقية": "Garage & upgrades", "المطبخ — شراء وبيع": "Kitchen — buy & sell", "مكوّنات المطبخ": "Kitchen stock", "كل أوردر بياكل وحدة — الشراء 3 كوينز والبيع في الأوردر بيغطيه": "Each order uses one unit — 3 coins to buy, covered by the order price", "الأصول — دخل بيشتغل لوحده": "Assets — income that runs itself", "دخل الأصول الحالي:": "Current asset income:", "· السقف 45% من دخل شغلك اليدوي": "· capped at 45% of your manual income", "عجلة دليفري": "Delivery bicycle", "عربية توصيل": "Delivery car", "ترقية المحرك — موتوسيكل": "Engine upgrade — motorcycle", "محرك أقوى": "Stronger engine", "شنطة أكبر": "Bigger bag", "مطبخ أكبر": "Bigger kitchen", "منطقة الميناء": "Harbour district", "مقفولة لحد لفل 3": "Locked until level 3", "لفل 3": "Level 3", "وصّل 5 طلبات": "Deliver 5 orders", "3 توصيلات في الوقت ورا بعض": "3 on-time deliveries in a row", "خلّي تقييمك 4.5 أو أعلى في 3 توصيلات": "Keep a 4.5+ rating across 3 deliveries", "خلص الشيفت": "Shift over", "شيفت جديد": "New shift", "ابدأ من أول الشارع": "Start from the top of the street", "الشاشة الرئيسية": "Home screen", "جراج ومهام": "Garage & missions", "شركة ميك أوردر": "Make Order Co.", "رصيد الشركة": "Company balance", "طلبات مستنية": "Waiting orders", "قيد التوصيل": "Out for delivery", "توصيلات مكتملة": "Completed deliveries", "خريطة حقيقية — شوارع السويس": "Real map — Suez streets", "مفيش أوردر في الطريق.": "No order on the way.", "مفيش حركات لسه.": "No transactions yet.", "مفيش طلبات مستنية — وزّعت كل اللي جالك.": "No waiting orders — you cleared the queue.", "مفيش طلبات واردة حالياً": "No incoming orders right now", "مفيش أوردر في الطريق": "No order on the way", "عيّن دليفري جديد": "Hire a new courier", "مطعمك — أبو النور": "Your restaurant — Abu El-Nour", "محطة بنزين": "Petrol station", "رجوع للعبة": "Back to game", "المتاجر على الخريطة": "Stores on the map", "دوس على المتجر": "Tap a store", "التوصيل إلى": "Delivering to", "شارع النيل ١٢ — السويس · الدور ٣": "12 Nile St — Suez · Floor 3", "رصيد المحفظة": "Wallet balance", "ترتيب الدليفريين": "Courier leaderboard", "المتاجر القريبة منك": "Stores near you", "تأكيد الأوردر": "Confirm order", "تتبع الأوردر": "Track order", "قيّم الدليفري": "Rate the courier", "السلة فاضية": "Your cart is empty", "اختار صنف": "Pick an item", "الدفع من رصيد اللعبة. مفيش أي دفع حقيقي ومفيش بيانات دفع.": "Paid from your in-game balance. No real payment, no payment details.", "رصيد داخل اللعبة فقط — مفيش سحب ولا تحويل ولا شراء حقيقي.": "In-game balance only — no withdrawals, transfers or real purchases.", "رسوم الخدمة 3.5%": "Service fee 3.5%", "كاش باك كوينز 2%": "2% coins cashback", "كاش باك رجعلك": "Cashback returned", "خصم التأخير": "Late penalty", "شحن وهمي +100": "Simulated top-up +100", "الأسطول (2 دليفري)": "Fleet (2 couriers)", "طلبات مستنية توزيع": "Orders waiting for dispatch", "أوردرات شغالة": "Active orders", "آخر الحركات": "Recent transactions", "الطلب معاك": "Order picked up", "روح للمطعم": "Head to the restaurant", "روح للعميل": "Head to the customer", "الطلب في الشنطة": "Order in the bag", "طلب جديد": "New order", "من مطعم": "From restaurant", "إلى عميل": "To customer", "الوقت المتاح": "Time available", "دي محاكاة داخل لعبة. مفيش أكل بيتعمل ومفيش حد مستني الطلب ده فعلاً.": "This is a game simulation. No food is made and nobody is really waiting.", "فاصل على السعر": "Negotiate price", "اقبل الطلب": "Accept order", "اقبل السعر": "Accept price", "الأجر اتخصم": "Pay was cut", "اتقبل الأوردر": "Order accepted", "المطبخ حضّره": "Kitchen prepared it", "الدليفري في الطريق": "Courier on the way", "الطلب ضاع": "Order lost", "اتخطى التقييم — الكاش باك اتحسب": "Rating skipped — cashback counted", "التقييم نزل": "Rating dropped", "الرصيد مش كافي — اشحن من المحفظة": "Not enough balance — top up your wallet", "الشنطة صغيرة على الطلب ده — ترقّى الشنطة في الجراج": "Bag too small for this order — upgrade it in the garage", "الطلب راح لطابور الشركة — عيّن دليفري": "Order went to the company queue — hire a courier", "العميل ساب الطلب وخلاص": "The customer dropped the order", "العميل وافق على السعر الأعلى": "The customer accepted the higher price", "الفانوس الأزرق": "The Blue Lantern", "الواحة الصغيرة": "The Little Oasis", "النجمة الخضراء": "Green Star", "سلة البيت": "Home Basket", "المرجان بلازا": "Al-Morjan Plaza", "السنبلة الذهبية": "Golden Sunbula", "أحمد كمال": "Ahmed Kamal", "كشري كبير + سلطة": "Large koshary + salad", "2 شاورما فراخ": "2 chicken shawarma", "بيتزا مارجريتا وسط": "Medium margherita pizza", "برجر دوبل + بطاطس": "Double burger + fries", "شاي وكنافة": "Tea & konafa", "أوردر مكتبي": "Office order", "بدون لوحة": "no plate", "أعلى مستوى": "Maxed", "تشيل 1 طلب · مستوى 1/3": "Carries 1 order · level 1/3", "أصناف أكتر وأوردر أغلى +0% · مستوى 1/3": "More items, pricier orders +0% · level 1/3", "اتفتحت — طلبات أبعد وأجر أعلى": "Unlocked — longer trips, better pay", "الدليفري ده معاه أعلى عربية": "This courier has the best car", "عيّن دليفري": "Hire a courier"};
var TOKENS  = {"وحدات": "units", "سيف": "Seif", "ث": "s", "إلى": "To", "توصيل": "delivery", "خفيفة": "Light", "متوازن": "Balanced", "السرعة": "Speed", "وحدات": "units", "للوحدة": "per unit", "توصيلة": "delivery", "كسب": "earned", "متاح": "Available", "طوّر": "Upgrade", "يستنى": "waiting", "لعبة": "Game", "عميل": "Customer", "عجلة": "Bicycle", "موتوسيكل": "Motorcycle", "عربية": "Car", "اسمك": "Your name", "مركبتك": "Your vehicle", "رتبتك:": "Your rank:", "مبتدئ": "Rookie", "جاهزة": "Ready", "الجراج": "Garage", "رجوع": "Back", "بدّل": "Switch", "الحالية": "Current", "الكسب": "Earnings", "التقييم": "Rating", "طلبات": "Orders", "شغالة": "Running", "دليفريين": "Couriers", "المتجر": "Store", "العميل": "Customer", "الدليفري": "Courier", "مطعم": "Restaurant", "سوبرماركت": "Supermarket", "صيدلية": "Pharmacy", "مخبز": "Bakery", "برج": "Tower", "الرئيسية": "Home", "موقعك": "You", "بيت": "Home", "المحفظة": "Wallet", "مفتوح": "Open", "الدفع": "Payment", "وهمي": "Simulated", "المطلوب": "Amount due", "الإجمالي": "Subtotal", "الرصيد": "Balance", "فرامل": "Brake", "المسافة": "Distance", "رفض": "Decline", "متاح": "Available", "وصل": "Arrived", "مطعمك": "Your restaurant", "الجامع": "The mosque", "الطريق": "The road", "الرصيف": "The pavement", "العافية": "Al-Afiya", "الصباح": "Al-Sabah", "النورس": "The Seagull", "الوفرة": "Al-Wafra", "المسافر": "Al-Mosafer", "المرجان": "Al-Morjan", "المنارة": "The Lighthouse", "البلسم": "Al-Balsam", "السنبلة": "Al-Sunbula", "المركز": "Downtown", "القاهرة": "Cairo", "الإسكندرية": "Alexandria", "القمر": "The Moon", "حسام": "Hossam", "مصطفى": "Mostafa", "رامي": "Rami", "أيمن": "Ayman", "كريم": "Karim", "شادي": "Shadi", "بلال": "Bilal", "طارق": "Tarek", "منى": "Mona", "هشام": "Hesham", "عمر": "Omar", "صنف": "item", "وحدة": "unit", "مستوى": "Level", "ترقية": "Upgrade", "كوينز": "coins", "كوينز/د": "coins/min", "كم/س": "km/h", "دقيقة": "min"};
var KEYEN = {"stronger_engine": "Stronger engine", "bigger_bag": "Bigger bag", "bigger_kitchen": "Bigger kitchen", "harbour": "Harbour district", "rank_legend": "Legend", "rank_pro": "Pro", "rank_worker": "Working", "rank_rookie": "Rookie", "bag_line": "Carries {0} orders · level {1}/3", "bag_line_1": "Carries {0} order · level {1}/3", "kitchen_line": "More items, pricier orders +{0}% · level {1}/3", "speed_line": "Speed {0} km/h · level {1}/4", "upgrade_line": "Upgrade · {0} coins", "area_open": "Unlocked — longer trips, better pay", "area_locked": "Locked until level 3", "open_btn": "Open", "tip_line2": "On time! +{0} coins", "tip_sub": "Tip {0} − fuel {1} coins", "stock_out": "Kitchen stock is out — buy from the garage first", "accept": "Accept order", "best_shift": "Best shift", "cash": "coins", "daily_done": "Daily bonus collected", "daily_ready": "Ready", "daily_wait": "Tomorrow", "dropoff": "Drop-off", "km": "m", "maxed": "Maxed", "miss_fail": "3 orders lost", "new_best": "New record", "no_cash": "Not enough money", "order_new": "New order", "pickup": "Pickup", "rating": "Rating", "sec": "s", "shift_over": "Shift over", "sound_off": "Sound off", "sound_on": "Sound on", "tip_line": "On-time deliveries: {0}", "your_rank": "Your rank"};
var DICT = {"stronger_engine": "محرك أقوى", "bigger_bag": "شنطة أكبر", "bigger_kitchen": "مطبخ أكبر", "harbour": "منطقة الميناء", "rank_legend": "أسطورة", "rank_pro": "محترف", "rank_worker": "شغّال", "rank_rookie": "مبتدئ", "bag_line": "تشيل {0} طلب · مستوى {1}/3", "bag_line_1": "تشيل {0} طلب · مستوى {1}/3", "kitchen_line": "أصناف أكتر وأوردر أغلى +{0}% · مستوى {1}/3", "speed_line": "السرعة {0} كم/س · مستوى {1}/4", "upgrade_line": "ترقية · {0} كوينز", "area_open": "اتفتحت — طلبات أبعد وأجر أعلى", "area_locked": "مقفولة لحد لفل 3", "open_btn": "مفتوحة", "tip_line2": "في الوقت! +{0} كوينز", "tip_sub": "بقشيش {0} − بنزين {1} كوينز", "stock_out": "مكوّنات المطبخ خلصت — اشتري من الجراج الأول", "مكسب اليوم:": "Today's profit:", "خفيفة": "Light", "متوازن": "Balanced", "توصيل": "delivery", "مهمة خلصت": "Mission done", "accept": "اقبل الطلب", "best_shift": "أفضل شيفت", "cash": "كوينز", "daily_done": "استلمت مكافأة اليوم", "daily_ready": "جاهزة", "daily_wait": "بكرة", "dropoff": "التسليم", "km": "م", "maxed": "أعلى مستوى", "miss_fail": "3 أوردرات ضاعت", "new_best": "رقم قياسي جديد", "no_cash": "الفلوس مش كافية", "order_new": "طلب جديد", "pickup": "استلام", "rating": "التقييم", "sec": "ث", "shift_over": "خلص الشيفت", "sound_off": "الصوت مقفول", "sound_on": "الصوت شغال", "tip_line": "توصيلات في الوقت: {0}", "your_rank": "رتبتك", "لعبة": "Game", "— مفيش طلبات ولا فلوس حقيقية": "— no real orders or money", "طلبك بالسعر اللي يناسبك": "Your delivery, at your price", "شركة التوصيل / أسطول": "Delivery company / fleet", "حساب عميل": "Customer account", "مطعمي / مشروعي": "My restaurant / business", "اكتب اسمك واختار دورك": "Type your name and pick your role", "كابتن توصيل": "Delivery captain", "تستلم الطلبات وتوصّلها": "Take orders and deliver them", "عميل": "Customer", "تطلب وتتابع وتدفع": "Order, track and pay", "مركبتك ولوحة رقمها": "Your vehicle and plate", "عجلة": "Bicycle", "خفيفة · بطيئة": "Light · slow", "موتوسيكل": "Motorcycle", "أسرع · ألفّ": "Faster · agile", "عربية": "Car", "أسرع قدام · تقيلة في اللف": "Fast on straights · heavy in turns", "ابدأ اللعب": "Start playing", "اسمك": "Your name", "رقم اللوحة اللي تعجبك": "Any plate number you like", "مركبتك": "Your vehicle", "أفضل شيفت:": "Best shift:", "رتبتك:": "Your rank:", "· التقييم": "· Rating", "مبتدئ": "Rookie", "مكافأة اليوم": "Daily bonus", "جاهزة": "Ready", "مهام اليوم": "Daily missions", "الجراج": "Garage", "وضع التاجر (مطعم أو متجر بيديره اللاعب) — في النسخة الجاية": "Merchant mode (a shop the player runs) — next version", "الجراج والترقية": "Garage & upgrades", "رجوع": "Back", "بدّل": "Switch", "الحالية": "Current", "المطبخ — شراء وبيع": "Kitchen — buy & sell", "مكوّنات المطبخ": "Kitchen stock", "كل أوردر بياكل وحدة — الشراء 3 كوينز والبيع في الأوردر بيغطيه": "Each order uses one unit — 3 coins to buy, covered by the order price", "الأصول — دخل بيشتغل لوحده": "Assets — income that runs itself", "دخل الأصول الحالي:": "Current asset income:", "· السقف 45% من دخل شغلك اليدوي": "· capped at 45% of your manual income", "عجلة دليفري": "Delivery bicycle", "عربية توصيل": "Delivery car", "ترقية المحرك — موتوسيكل": "Engine upgrade — motorcycle", "محرك أقوى": "Stronger engine", "شنطة أكبر": "Bigger bag", "مطبخ أكبر": "Bigger kitchen", "منطقة الميناء": "Harbour district", "مقفولة لحد لفل 3": "Locked until level 3", "لفل 3": "Level 3", "وصّل 5 طلبات": "Deliver 5 orders", "3 توصيلات في الوقت ورا بعض": "3 on-time deliveries in a row", "خلّي تقييمك 4.5 أو أعلى في 3 توصيلات": "Keep a 4.5+ rating across 3 deliveries", "خلص الشيفت": "Shift over", "الكسب": "Earnings", "التقييم": "Rating", "طلبات": "Orders", "شيفت جديد": "New shift", "ابدأ من أول الشارع": "Start from the top of the street", "الشاشة الرئيسية": "Home screen", "جراج ومهام": "Garage & missions", "شركة ميك أوردر": "Make Order Co.", "رصيد الشركة": "Company balance", "شغالة": "Running", "طلبات مستنية": "Waiting orders", "قيد التوصيل": "Out for delivery", "توصيلات مكتملة": "Completed deliveries", "دليفريين": "Couriers", "المتجر": "Store", "العميل": "Customer", "الدليفري": "Courier", "خريطة حقيقية — شوارع السويس": "Real map — Suez streets", "مفيش أوردر في الطريق.": "No order on the way.", "مفيش حركات لسه.": "No transactions yet.", "مفيش طلبات مستنية — وزّعت كل اللي جالك.": "No waiting orders — you cleared the queue.", "مفيش طلبات واردة حالياً": "No incoming orders right now", "مفيش أوردر في الطريق": "No order on the way", "عيّن دليفري جديد": "Hire a new courier", "مطعمك — أبو النور": "Your restaurant — Abu El-Nour", "مطعم": "Restaurant", "سوبرماركت": "Supermarket", "صيدلية": "Pharmacy", "مخبز": "Bakery", "برج": "Tower", "محطة بنزين": "Petrol station", "الرئيسية": "Home", "رجوع للعبة": "Back to game", "المتاجر على الخريطة": "Stores on the map", "دوس على المتجر": "Tap a store", "موقعك": "You", "التوصيل إلى": "Delivering to", "بيت": "Home", "شارع النيل ١٢ — السويس · الدور ٣": "12 Nile St — Suez · Floor 3", "رصيد المحفظة": "Wallet balance", "المحفظة": "Wallet", "ترتيب الدليفريين": "Courier leaderboard", "المتاجر القريبة منك": "Stores near you", "تأكيد الأوردر": "Confirm order", "تتبع الأوردر": "Track order", "قيّم الدليفري": "Rate the courier", "مفتوح": "Open", "السلة فاضية": "Your cart is empty", "اختار صنف": "Pick an item", "الدفع": "Payment", "وهمي": "Simulated", "الدفع من رصيد اللعبة. مفيش أي دفع حقيقي ومفيش بيانات دفع.": "Paid from your in-game balance. No real payment, no payment details.", "رصيد داخل اللعبة فقط — مفيش سحب ولا تحويل ولا شراء حقيقي.": "In-game balance only — no withdrawals, transfers or real purchases.", "المطلوب": "Amount due", "الإجمالي": "Subtotal", "رسوم الخدمة 3.5%": "Service fee 3.5%", "كاش باك كوينز 2%": "2% coins cashback", "كاش باك رجعلك": "Cashback returned", "خصم التأخير": "Late penalty", "شحن وهمي +100": "Simulated top-up +100", "الرصيد": "Balance", "الأسطول (2 دليفري)": "Fleet (2 couriers)", "طلبات مستنية توزيع": "Orders waiting for dispatch", "أوردرات شغالة": "Active orders", "آخر الحركات": "Recent transactions", "الطلب معاك": "Order picked up", "روح للمطعم": "Head to the restaurant", "روح للعميل": "Head to the customer", "الطلب في الشنطة": "Order in the bag", "فرامل": "Brake", "طلب جديد": "New order", "من مطعم": "From restaurant", "إلى عميل": "To customer", "المسافة": "Distance", "الوقت المتاح": "Time available", "دي محاكاة داخل لعبة. مفيش أكل بيتعمل ومفيش حد مستني الطلب ده فعلاً.": "This is a game simulation. No food is made and nobody is really waiting.", "رفض": "Decline", "فاصل على السعر": "Negotiate price", "اقبل الطلب": "Accept order", "اقبل السعر": "Accept price", "الأجر اتخصم": "Pay was cut", "متاح": "Available", "اتقبل الأوردر": "Order accepted", "المطبخ حضّره": "Kitchen prepared it", "الدليفري في الطريق": "Courier on the way", "وصل": "Arrived", "الطلب ضاع": "Order lost", "اتخطى التقييم — الكاش باك اتحسب": "Rating skipped — cashback counted", "التقييم نزل": "Rating dropped", "الرصيد مش كافي — اشحن من المحفظة": "Not enough balance — top up your wallet", "الشنطة صغيرة على الطلب ده — ترقّى الشنطة في الجراج": "Bag too small for this order — upgrade it in the garage", "الطلب راح لطابور الشركة — عيّن دليفري": "Order went to the company queue — hire a courier", "العميل ساب الطلب وخلاص": "The customer dropped the order", "العميل وافق على السعر الأعلى": "The customer accepted the higher price", "مطعمك": "Your restaurant", "الجامع": "The mosque", "الطريق": "The road", "الرصيف": "The pavement", "الفانوس الأزرق": "The Blue Lantern", "الواحة الصغيرة": "The Little Oasis", "العافية": "Al-Afiya", "الصباح": "Al-Sabah", "النورس": "The Seagull", "الوفرة": "Al-Wafra", "المسافر": "Al-Mosafer", "النجمة الخضراء": "Green Star", "سلة البيت": "Home Basket", "المرجان بلازا": "Al-Morjan Plaza", "المرجان": "Al-Morjan", "المنارة": "The Lighthouse", "البلسم": "Al-Balsam", "السنبلة": "Al-Sunbula", "السنبلة الذهبية": "Golden Sunbula", "المركز": "Downtown", "القاهرة": "Cairo", "الإسكندرية": "Alexandria", "القمر": "The Moon", "حسام": "Hossam", "مصطفى": "Mostafa", "رامي": "Rami", "أيمن": "Ayman", "كريم": "Karim", "شادي": "Shadi", "بلال": "Bilal", "طارق": "Tarek", "منى": "Mona", "هشام": "Hesham", "عمر": "Omar", "أحمد كمال": "Ahmed Kamal", "كشري كبير + سلطة": "Large koshary + salad", "2 شاورما فراخ": "2 chicken shawarma", "بيتزا مارجريتا وسط": "Medium margherita pizza", "برجر دوبل + بطاطس": "Double burger + fries", "شاي وكنافة": "Tea & konafa", "أوردر مكتبي": "Office order", "صنف": "item", "وحدة": "unit", "بدون لوحة": "no plate", "مستوى": "Level", "ترقية": "Upgrade", "أعلى مستوى": "Maxed", "تشيل 1 طلب · مستوى 1/3": "Carries 1 order · level 1/3", "أصناف أكتر وأوردر أغلى +0% · مستوى 1/3": "More items, pricier orders +0% · level 1/3", "اتفتحت — طلبات أبعد وأجر أعلى": "Unlocked — longer trips, better pay", "الدليفري ده معاه أعلى عربية": "This courier has the best car", "عيّن دليفري": "Hire a courier", "كوينز": "coins", "كوينز/د": "coins/min", "كم/س": "km/h", "دقيقة": "min", "ث": "s", "م": "M", "د": "B", "ع": "C", "ص": "P", "ش": "B", "ط": "K", "س": "S", "ب": "B", "ج": "F", "ح": "H"};

var AR = /[\u0600-\u06FF]/;
var KEY = 'mo_lang';
var LANG = 'ar';
try { LANG = localStorage.getItem(KEY) || ''; } catch(e){}
if (LANG !== 'ar' && LANG !== 'en'){
  var n = (navigator.language || navigator.userLanguage || 'en').toLowerCase();
  LANG = (n.indexOf('ar') === 0) ? 'ar' : 'en';
}
var PK = Object.keys(PHRASES).sort(function(a,b){ return b.length - a.length; });

function enOf(s){
  var t = s.trim();
  if (!t) return s;
  if (DICT[t] !== undefined) return s.replace(t, DICT[t]);
  var out = t.replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0) - 0x0660); }), i;
  for (i = 0; i < PK.length; i++){
    if (out.indexOf(PK[i]) > -1) out = out.split(PK[i]).join(PHRASES[PK[i]]);
  }
  out = out.replace(/([0-9\u0660-\u0669]+)\s*من\s*([0-9\u0660-\u0669]+)/g, '$1 of $2')
           .replace(/\u00b7\s*([0-9\u0660-\u0669]+)\s*ص/g, '\u00b7 $1 PM');
  /* أرقام ووحدات */
  out = out.replace(/([0-9]+(?:\.[0-9]+)?)\s*كوينز\/د/g, '$1 coins/min')
           .replace(/([0-9]+(?:\.[0-9]+)?)\s*كوينز/g, '$1 coins')
           .replace(/([0-9\u0660-\u0669]+)\s*كم\/س/g, '$1 km/h')
           .replace(/([0-9\u0660-\u0669]+)\s*دقيقة/g, '$1 min')
           .replace(/([0-9\u0660-\u0669]+)\s*ث(\s|$)/g, '$1 s$2')
           .replace(/([0-9\u0660-\u0669]+)\s*م(\s|$)/g, '$1 m$2')
           .replace(/([0-9\u0660-\u0669]+)\s*م$/g, '$1 m')
           .replace(/([0-9\u0660-\u0669]+)\s*ث$/g, '$1 s');
  out = out.replace(/(Restaurant|Supermarket|Pharmacy|Bakery|Tower|Petrol station) ((?:The |Al-|Home |Green |Golden )?[A-Z][A-Za-z-]+(?: [A-Z][A-Za-z-]+)?)/g,
    function(m, t, n){ if (n === 'The' || n.length < 4) return m; return n + ' (' + t + ')'; });
  /* كلمة كلمة */
  var parts = out.split(/([\s\u00b7\u060c.,:;!؟()\/\u2605]+)/);
  for (i = 0; i < parts.length; i++){
    var w = parts[i];
    if (w && TOKENS[w] !== undefined) parts[i] = TOKENS[w];
  }
  out = parts.join('');
  /* وحدات وأرقام */
  out = out.replace(/([0-9\u0660-\u0669]+)\s*(?:EGP|coins)/g, '$1 coins')
           .replace(/([0-9\u0660-\u0669]+)\s*km\/h/g, '$1 km/h');
  return out;
}
function arOf(node){
  return (node.__ar !== undefined) ? node.__ar : node.nodeValue;
}
var obs = null, busy = false;
function walk(node){
  if (node.nodeType === 3){
    var cur = node.nodeValue;
    if (!AR.test(cur)) return;
    if (node.__ar === undefined) node.__ar = cur;
    var nv = enOf(node.__ar);
    if (nv !== cur) node.nodeValue = nv;
    return;
  }
  if (node.nodeType !== 1) return;
  if (node.getAttribute && node.getAttribute('data-nol10n')) return;
  var tag = node.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE') return;
  if (node.getAttribute){
    var ph = node.getAttribute('placeholder');
    if (ph && AR.test(ph)){ if (node.__arPh === undefined) node.__arPh = ph; var np = enOf(node.__arPh); if (np !== ph) node.setAttribute('placeholder', np); }
  }
  for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
}
function pass(){
  if (busy) return;
  busy = true;
  if (obs) obs.disconnect();
  try {
    if (LANG === 'en') walk(document.body);
    else restore(document.body);
  } catch(e){}
  if (obs) obs.observe(document.body, { childList:true, subtree:true, characterData:true });
  busy = false;
}
function restore(node){
  if (node.nodeType === 3){
    if (node.__ar !== undefined && node.nodeValue !== node.__ar) node.nodeValue = node.__ar;
    return;
  }
  if (node.nodeType !== 1) return;
  if (node.__arPh !== undefined && node.getAttribute('placeholder') !== node.__arPh) node.setAttribute('placeholder', node.__arPh);
  for (var i = 0; i < node.childNodes.length; i++) restore(node.childNodes[i]);
}
window.T = function(k, args){
  var s;
  if (LANG === 'en'){ s = KEYEN[k]; if (s === undefined) s = DICT[k]; if (s === undefined) s = PHRASES[k]; }
  else { if (AR.test(String(k))) { s = k; } else { s = DICT[k]; if (s === undefined) s = PHRASES[k]; } }
  if (s === undefined) s = k;
  if (args) for (var i=0;i<args.length;i++) s = s.replace('{'+i+'}', String(args[i]));
  return s;
};
window.curLang = function(){ return LANG; };
window.LT = function(t){ try { return (LANG === 'en') ? enOf(String(t)) : String(t); } catch(e){ return t; }; };
window.applyLang = function(){
  document.documentElement.lang = LANG;
  document.documentElement.dir = (LANG === 'ar') ? 'rtl' : 'ltr';
  var gb = document.getElementById('gameband');
  if (gb){ var t = gb.getAttribute(LANG === 'en' ? 'data-en' : 'data-ar'); if (t) gb.textContent = t; }
  var b = document.getElementById('btn-lang');
  if (b) b.textContent = (LANG === 'en') ? 'ع' : 'EN';
  pass();
};
window.setLang = function(l){
  LANG = (l === 'en') ? 'en' : 'ar';
  try { localStorage.setItem(KEY, LANG); } catch(e){}
  window.applyLang();
  if (window.onLangChanged) window.onLangChanged();
};
function snap(node){
  if (node.nodeType === 3){
    if (node.__ar === undefined && AR.test(node.nodeValue)) node.__ar = node.nodeValue;
    return;
  }
  if (node.nodeType !== 1) return;
  if (node.getAttribute && node.getAttribute('data-nol10n')) return;
  var tg = node.tagName;
  if (tg === 'SCRIPT' || tg === 'STYLE') return;
  for (var i = 0; i < node.childNodes.length; i++) snap(node.childNodes[i]);
}
function boot(){
  /* نحفظ النص العربي الأصلي قبل أي ترجمة، فالرجوع للعربي يرجّع كل حاجة */
  try { snap(document.body); } catch(e){}
  window.applyLang();
  obs = new MutationObserver(function(){ setTimeout(pass, 0); });
  obs.observe(document.body, { childList:true, subtree:true, characterData:true });
  setInterval(pass, 900);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();
