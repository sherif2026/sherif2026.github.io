/* ============================================================
   Referee Call — the incident tables, shared by both renderers.
   The 3D scene and the 2D fallback must never drift apart, so the
   incidents, the calls and the rewarded pack live here once.
   ES5 only: this page also runs in Chromium 52 WebViews.
   ============================================================ */
window.RF_INCIDENTS=[
  { txt:celiaT('التحام عادي على الكرة'), anim:'fair', ok:'on', ok2:'', zone:'open' },
  { txt:celiaT('تدخل قوي بقدم مرفوعة'), anim:'tackle', ok:'fk', ok2:'yellow', zone:'open' },
  { txt:celiaT('لمسة يد داخل المنطقة'), anim:'hand', ok:'pen', ok2:'', zone:'box' },
  { txt:celiaT('لمسة يد خارج المنطقة'), anim:'hand', ok:'fk', ok2:'', zone:'open' },
  { txt:celiaT('سقوط بلا لمس'), anim:'dive', ok:'yellow', ok2:'', zone:'open' },
  { txt:celiaT('تدخل عنيف من الخلف'), anim:'tackle', ok:'red', ok2:'', zone:'open' },
  { txt:celiaT('شد القميص داخل المنطقة'), anim:'push', ok:'pen', ok2:'', zone:'box' },
  { txt:celiaT('عرقلة على حافة المنطقة'), anim:'tackle', ok:'fk', ok2:'', zone:'edge' },
  { txt:celiaT('دفع بيد مرفوعة'), anim:'push', ok:'fk', ok2:'yellow', zone:'open' },
  { txt:celiaT('التحام كتف بكتف'), anim:'fair', ok:'on', ok2:'', zone:'open' },
  { txt:celiaT('تسلل واضح'), anim:'offside', ok:'fk', ok2:'', zone:'edge', cam:[0.35,0.12,0.5] },
  { txt:celiaT('اعتراض على القرار'), anim:'dissent', ok:'yellow', ok2:'', zone:'open', cam:[-0.25,-0.06,0.35] },
  { txt:celiaT('خطأ من الحارس داخل المنطقة'), anim:'keeper', ok:'pen', ok2:'', zone:'box', cam:[-0.15,0.10,-0.35] },
  { txt:celiaT('دفع في الحائط'), anim:'wall', ok:'fk', ok2:'yellow', zone:'edge', cam:[0.3,0.05,-0.2] },
  { txt:celiaT('فوضى داخل المنطقة'), anim:'scramble', ok:'on', ok2:'', zone:'box', cam:[0.2,0.08,0.3] },
  { txt:celiaT('تدخل من الخلف على الكاحل'), anim:'behind', ok:'red', ok2:'', zone:'open', cam:[-0.3,0.02,0.25] }
];
window.RF_CALLS={ on:celiaT('استمرار'), fk:celiaT('خطأ'), pen:celiaT('بينالتي'), yellow:celiaT('أصفر'), red:celiaT('أحمر') };

/* ===== حزمة السيناريوهات الإضافية: تُفتح باختيار اللاعب بعد إعلان مكافأة ===== */
window.RF_EXTRA=[
  { txt:celiaT('تدخل بمرفق في وجه المنافس'), anim:'tackle', ok:'red', ok2:'', zone:'open' },
  { txt:celiaT('إمساك الخصم من قميصه خارج المنطقة'), anim:'push', ok:'fk', ok2:'', zone:'open' },
  { txt:celiaT('دفع الحارس للمهاجم قبل الكرة'), anim:'keeper', ok:'fk', ok2:'', zone:'edge' },
  { txt:celiaT('احتجاج عنيف على قرار الحكم'), anim:'dissent', ok:'red', ok2:'', zone:'open' },
  { txt:celiaT('تسلل بعد ارتداد الكرة من العارضة'), anim:'offside', ok:'fk', ok2:'', zone:'edge' },
  { txt:celiaT('عرقلة آخر مدافع أمام المرمى'), anim:'behind', ok:'red', ok2:'', zone:'edge' }
];
