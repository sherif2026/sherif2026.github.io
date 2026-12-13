صفحة Celia Games — طريقة الرفع
================================

المجلد الذي ترفعه: celia-games
الرابط: https://sherif2026.github.io/celia-games/

كل الملفات في مجلد واحد (بدون مجلدات فرعية) حتى يتم الرفع مرة واحدة.

الخطوات
1. افتح: https://github.com/sherif2026/sherif2026.github.io
2. Add file → Upload files
3. اسحب كل ملفات مجلد celia-games (٢٢ ملفاً) إلى صفحة الرفع.
4. تأكد أن المسار في الأعلى هو celia-games/ (لو لم يكن، اكتب celia-games/ قبل اسم الملف).
5. اكتب: add celia games portal → Commit changes
6. افتح: https://sherif2026.github.io/celia-games/

الملفات
index.html          صفحة الألعاب (عربي RTL، للجوال أولاً)
*.html              الألعاب (كل لعبة ملف مستقل)
*.png               أيقونات الألعاب من المتاجر ومن لوحة AppCreator24
README-UPLOAD.txt   هذا الملف

ملاحظات
• لا ترفع index.html إلى جذر المستودع. الجذر فيه index.html و app-ads.txt
  الخاص بشبكات الإعلان. الصفحة تعيش داخل مجلد celia-games فقط.
• مساحة الإعلان: العنصر id="ad-slot" في index.html.
  كود AdSense وGameDistribution جاهز في آخر الملف داخل تعليق.
• زر "حمّل من هواوي": في كل بطاقة يوجد
  <a class="store" data-store=""> — ضع رابط صفحة التطبيق في AppGallery داخل data-store
  وسيظهر الزر وسطر "متاح كمان على هواوي" تلقائياً. البطاقات التي بلا رابط يبقى الزر مخفياً.
• سنيك زون لعبة SillySnake من iDev.Games مضمّنة بكود التضمين الرسمي؛ إعلاناتها لهم.
• شطرنج ضد الذكاء الاصطناعي يحمّل محرك الشطرنج من cdnjs، ويحتاج إنترنت.
