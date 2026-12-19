/* ===== جسر الإعلانات: البانر ثابت على كل الشاشات، والبيني عند تغيير التاب ===== */
(function(){
  function celiaShell(name){
    try{
      var b = window.AndroidInterface || window.Android || window.CeliaShell;
      if (b && typeof b[name] === 'function') { b[name](); return true; }
    }catch(e){}
    return false;
  }

  /* The banner stays up on every screen. This app has no full-screen state of its own, so
     onGameOpen is never called: the only thing that ever covers the page is an interstitial,
     and the shell puts the banner back itself when that closes.
     A tab change is the app's only natural break, so it reports one. The shell decides whether
     an interstitial is due and paces it at one per two minutes. */
  var tabs = document.querySelectorAll('.tab[data-view]');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', function(){ celiaShell('onGameClose'); });
  }

  /* once at load, so the shell has the banner up and knows the app is on a break */
  celiaShell('onGameClose');

  /* no rewarded button in this app: defined so a stray completion can never land on undefined */
  window.onRewardedAdFailed = function(){};
})();
