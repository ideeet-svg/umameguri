// アカウント（メール＋パスワード）と記録のクラウド保存。Firebase Authentication と Cloud Firestore を使う。
// データは users/{uid} の1文書に { email, log, tk, updatedAt }。馬券の写真は送らない。
const CFG = window.FB_CONFIG;
const A = window.__umAuth = { enabled: !!CFG, user: null, msg: '' };
const rerender = () => window.__umRender?.();
if (CFG) {
  const V = '10.14.1', base = `https://www.gstatic.com/firebasejs/${V}/`;
  const { initializeApp } = await import(base + 'firebase-app.js');
  const au = await import(base + 'firebase-auth.js');
  const fs = await import(base + 'firebase-firestore.js');
  const app = initializeApp(CFG), auth = au.getAuth(app), db = fs.getFirestore(app);
  auth.languageCode = 'ja';
  const ERR = {
    'auth/invalid-email': 'メールアドレスの形が正しくありません',
    'auth/email-already-in-use': 'このメールアドレスはもう登録されています。ログインしてください',
    'auth/weak-password': 'パスワードは8文字以上にしてください',
    'auth/invalid-credential': 'メールアドレスかパスワードが違います',
    'auth/wrong-password': 'メールアドレスかパスワードが違います',
    'auth/user-not-found': 'メールアドレスかパスワードが違います',
    'auth/user-disabled': 'このアカウントは停止されています。運営にお問い合わせください',
    'auth/too-many-requests': '試行回数が多すぎます。しばらくしてからもう一度お試しください',
    'auth/network-request-failed': 'インターネットにつながっていません',
    'auth/requires-recent-login': '安全のため、いったんログアウトしてログインし直してから削除してください',
  };
  const say = (m) => { A.msg = m; rerender(); };
  const fail = (e) => say(ERR[e.code] || 'うまくいきませんでした（' + (e.code || e.message) + '）');
  let timer = null, ready = false;
  const push = async () => {
    if (!A.user || !ready) return;
    try { await fs.setDoc(fs.doc(db, 'users', A.user.uid), { email: A.user.email, ...window.__umData(), updatedAt: fs.serverTimestamp() }); A.msg = '記録はクラウドにも保存されています（馬券の写真はこの端末だけ）'; }
    catch (e) { A.msg = 'クラウドへの保存に失敗しました。あとで自動でやり直します'; }
    rerender();
  };
  window.__umSync = () => { clearTimeout(timer); timer = setTimeout(push, 1500); };
  window.__umAuthDo = async (mode, email, pass) => {
    try {
      if (mode === 'in') await au.signInWithEmailAndPassword(auth, email, pass);
      else if (mode === 'up') await au.createUserWithEmailAndPassword(auth, email, pass);
      else if (mode === 'reset') { await au.sendPasswordResetEmail(auth, email); say('パスワード再設定のメールを送りました（届かないときは迷惑メールも見てください）'); }
      else if (mode === 'delete') { const u = auth.currentUser; await fs.deleteDoc(fs.doc(db, 'users', u.uid)); await au.deleteUser(u); say('アカウントを削除しました'); }
      else if (mode === 'out') { await au.signOut(auth); say('ログアウトしました。記録はこの端末に残っています'); }
    } catch (e) { fail(e); }
  };
  au.onAuthStateChanged(auth, async (u) => {
    A.user = u ? { uid: u.uid, email: u.email } : null; ready = false;
    if (u) {
      A.msg = 'クラウドの記録を読み込んでいます…'; rerender();
      try { const snap = await fs.getDoc(fs.doc(db, 'users', u.uid)); if (snap.exists()) window.__umMerge(snap.data()); ready = true; await push(); }
      catch (e) { A.msg = 'クラウドの記録を読み込めませんでした'; }
    }
    rerender();
  });
}
rerender();
