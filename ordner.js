(() => {
  'use strict';
  if (location.origin !== 'https://cams.finanzierungs-profis.de' || window.top !== window) return;
  const el = id => document.getElementById(id);
  const say = text => { el('status').textContent = text; };
  const reset = message => {
    el('openPicker').disabled = false;
    say(message);
  };
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
  const scope = 'https://www.googleapis.com/auth/drive.file';
  say('Halte die Client-ID und den eingeschränkten Picker-Schlüssel desselben Google-Projekts bereit.');
  el('load').hidden = false;
  el('load').onclick = async () => {
    el('load').hidden = true;
    say('Google Picker wird geladen …');
    try {
      await Promise.all([load('https://apis.google.com/js/api.js'),load('https://accounts.google.com/gsi/client')]);
      await new Promise((resolve,reject) => gapi.load('picker', {
        callback:resolve, onerror:reject, timeout:15000, ontimeout:reject
      }));
      el('fields').hidden = false;
      say('Bitte beide Angaben eintragen und die Ordnerauswahl starten.');
    } catch {
      say('Google konnte nicht geladen werden. Bitte Seite neu laden und Browser-Einstellungen prüfen.');
    }
  };
  async function selected(data) {
    if (data.action === 'cancel') return reset('Auswahl abgebrochen.');
    if (data.action !== 'picked') return;
    const doc = data.docs?.[0];
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(doc?.id || ''));
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    if (hash !== 'abf1ce6b9db457f132a672380b29742fd38b4558251cbd4e275a5b1626e53370' || doc.name !== 'CAMS – Tagesberichte') {
      return reset('Die Auswahl stimmt nicht mit dem Zielordner überein. Bitte prüfe die erteilte Berechtigung und das Konto.');
    }
    el('key').value = el('client').value = '';
    el('fields').hidden = true;
    say('Zielordner bestätigt. Schließe diesen Tab und melde „Ordner ausgewählt“ für den Verbindungstest.');
  }
  el('openPicker').onclick = () => {
    const client = el('client').value.trim();
    const key = el('key').value.trim();
    const project = /^(\d+)-[a-z0-9]+\.apps\.googleusercontent\.com$/i.exec(client);
    if (!project || !/^AIza[\w-]{35}$/.test(key)) return reset('Bitte Client-ID und Google-API-Schlüssel prüfen.');
    el('openPicker').disabled = true;
    say('Im Google-Fenster das Konto des Archivs auswählen.');
    const failed = () => reset('Anmeldung fehlgeschlagen. Prüfe Pop-ups und den autorisierten JavaScript-Ursprung im OAuth-Client.');
    try {
      google.accounts.oauth2.initTokenClient({
        client_id:client, scope, include_granted_scopes:false, error_callback:failed,
        callback:response => {
          if (!response.access_token || response.error) return failed();
          try {
            const p = google.picker;
            const view = new p.DocsView(p.ViewId.FOLDERS).setIncludeFolders(true)
              .setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder');
            const picker = new p.PickerBuilder().setAppId(project[1]).setDeveloperKey(key)
              .setOAuthToken(response.access_token).setOrigin(location.origin).setLocale('de')
              .setTitle('CAMS – Tagesberichte auswählen').addView(view).setCallback(selected).build();
            picker.setVisible(true);
          } catch { reset('Picker konnte nicht starten. Prüfe API-Schlüssel und Projekt.'); }
        }
      }).requestAccessToken({prompt:'select_account'});
    } catch { failed(); }
  };
  window.addEventListener('pagehide', () => { el('key').value = el('client').value = ''; });
})();
