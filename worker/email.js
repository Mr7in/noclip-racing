// The emails the game sends, through Resend. Estonian or English by the player's language.

const TEXT = {
	confirm: {
		et: { subject: 'Kinnita oma Tallinn Racingu konto', title: 'Kinnita oma e-post', body: 'Tere! Sinu Tallinn Racingu konto on peaaegu valmis. Vajuta nuppu, siis lähevad sinu ringiajad edetabelisse.', button: 'KINNITA JA SÕIDA', foot: 'Kui sa seda kontot ei loonud, siis jäta see kiri tähelepanuta.' },
		en: { subject: 'Confirm your Tallinn Racing account', title: 'Confirm your email', body: 'Hi! Your Tallinn Racing account is almost ready. Press the button and your lap times will go on the leaderboard.', button: 'CONFIRM AND DRIVE', foot: 'If you did not create this account, ignore this email.' },
	},
	reset: {
		et: { subject: 'Tallinn Racingu salasõna vahetamine', title: 'Vaheta salasõna', body: 'Keegi palus sinu Tallinn Racingu konto salasõna vahetada. Vajuta nuppu ja vali uus salasõna. Link kehtib ühe tunni.', button: 'VALI UUS SALASÕNA', foot: 'Kui see ei olnud sina, siis jäta see kiri tähelepanuta. Sinu salasõna jääb samaks.' },
		en: { subject: 'Reset your Tallinn Racing password', title: 'Reset your password', body: 'Someone asked to reset the password of your Tallinn Racing account. Press the button and choose a new one. The link works for one hour.', button: 'CHOOSE A NEW PASSWORD', foot: 'If this was not you, ignore this email. Your password stays the same.' },
	},
	// a street record taken from its holder (Dec 2026, career.js "Tänavarekordid"); %street, %by and %time are filled in
	beaten: {
		et: { subject: 'Sinu rekord tänaval %street on läinud', title: '%by võttis su rekordi', body: '%by sõitis tänava %street läbi ajaga %time ja on nüüd sinust kiirem. Tänav ootab sind tagasi.', button: 'VÕTA REKORD TAGASI', foot: 'Sa said selle kirja, sest sinu nimi oli selle tänava rekordi juures. Iga tänava kohta tuleb kõige rohkem üks kiri päevas.' },
		en: { subject: 'Your record on %street is gone', title: '%by took your record', body: '%by drove %street in %time and is now faster than you. The street is waiting for you.', button: 'TAKE IT BACK', foot: 'You got this email because your name was on this street record. At most one email a day per street.' },
	},
	// first place on any other board taken (17 Dec 2026, worker beatenMail); %board, %by and %time are filled in
	beaten_time: {
		et: { subject: 'Sinu aeg on üle sõidetud: %board', title: '%by sõitis sinu ajast üle', body: '%by sõitis edetabelis „%board“ aja %time ja on nüüd esimene. Sinu esikoht on läinud. Tule ja pane paremaks.', button: 'PANE PAREMAKS', foot: 'Said selle kirja, sest olid selles edetabelis esimene. Iga edetabeli kohta tuleb kõige rohkem üks kiri päevas.' },
		en: { subject: 'Your time was beaten: %board', title: '%by beat your time', body: '%by drove %time on the %board leaderboard and is now first. Your top spot is gone. Come back and beat it.', button: 'BEAT IT', foot: 'You got this email because you were first on this leaderboard. At most one email a day per leaderboard.' },
	},
	beaten_score: {
		et: { subject: 'Sinu rekord on ületatud: %board', title: '%by ületas sinu rekordi', body: '%by tegi edetabelis „%board“ tulemuse %time ja on nüüd esimene. Sinu esikoht on läinud. Tule ja pane paremaks.', button: 'PANE PAREMAKS', foot: 'Said selle kirja, sest olid selles edetabelis esimene. Iga edetabeli kohta tuleb kõige rohkem üks kiri päevas.' },
		en: { subject: 'Your record was beaten: %board', title: '%by beat your record', body: '%by set %time on the %board leaderboard and is now first. Your top spot is gone. Come back and beat it.', button: 'BEAT IT', foot: 'You got this email because you were first on this leaderboard. At most one email a day per leaderboard.' },
	},
};

const esc = s => String( s ).replace( /[&<>"]/g, c => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );

const STOP = { et: 'Ära saada mulle enam edetabeli kirju', en: 'Stop leaderboard emails' };

function html( m, lang, link, origin, unsub ) {

	const cell = 'font-family:Arial,Helvetica,sans-serif;padding-left:36px;padding-right:36px;';
	return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Tallinn Racing</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0c10;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0c10" style="background-color:#0b0c10;">
  <tr>
    <td align="center" style="padding:32px 12px;">
      <table width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#12151b" style="max-width:600px;width:100%;background-color:#12151b;">
        <tr>
          <td align="center" bgcolor="#12151b" style="background-color:#12151b;">
            <img src="${esc( origin )}/logo.png" width="600" height="150" alt="Tallinn Racing" border="0" style="display:block;width:100%;max-width:600px;height:auto;">
          </td>
        </tr>
        <tr>
          <td style="${cell}padding-top:8px;padding-bottom:8px;font-size:22px;line-height:30px;color:#eef0f2;font-weight:bold;">${esc( m.title )}</td>
        </tr>
        <tr>
          <td style="${cell}padding-top:4px;padding-bottom:20px;font-size:16px;line-height:24px;color:#c9cdd3;">${esc( m.body )}</td>
        </tr>
        <tr>
          <td align="left" style="padding:0 36px 28px 36px;">
            <table cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td bgcolor="#e0442e" style="background-color:#e0442e;">
                  <a href="${esc( link )}" style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:20px;color:#ffffff;font-weight:bold;text-decoration:none;letter-spacing:2px;">${esc( m.button )}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="${cell}padding-top:0;padding-bottom:28px;font-size:13px;line-height:20px;color:#8a8f98;">${esc( m.foot )}${ unsub ? `<br><a href="${esc( unsub )}" style="color:#8a8f98;text-decoration:underline;">${STOP[ lang ]}</a>` : '' }</td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

}

// kind: a key of TEXT. `unsub`: the off-switch page of the record mails (a footer link and the List-Unsubscribe headers,
// so Gmail shows its own unsubscribe button). Returns true when a sender took the email.
// Cloudflare's own Email Sending first (binding EMAIL, from hello@tallinn.racing). When it refuses, Resend from the old address, so nobody is
// left without a confirmation or reset mail; that way out goes once the first one has proved itself (error `mail: cloudflare` in the logs).
export async function sendMail( env, kind, lang, to, link, origin, vars = null, unsub = null ) {

	const L = lang === 'en' ? 'en' : 'et';
	let m = TEXT[ kind ][ L ];
	if ( vars ) m = Object.fromEntries( Object.entries( m ).map( ( [ k, v ] ) => [ k, v.replace( /%(\w+)/g, ( a, n ) => vars[ n ] ?? a ) ] ) );
	const mail = { to, subject: m.subject, html: html( m, L, link, origin, unsub ), text: m.title + '\n\n' + m.body + '\n\n' + link + '\n\n' + m.foot + ( unsub ? '\n' + STOP[ L ] + ': ' + unsub : '' ),
		...( unsub ? { headers: { 'List-Unsubscribe': '<' + unsub + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {} ) };
	if ( env.EMAIL ) try {

		await env.EMAIL.send( { ...mail, from: { email: env.MAIL_ADDRESS, name: 'Tallinn Racing' } } );
		return true;

	} catch ( e ) { console.error( 'mail: cloudflare', e && e.code, e && e.message ); }
	if ( ! env.RESEND_API_KEY ) return false;
	const r = await fetch( 'https://api.resend.com/emails', {
		method: 'POST',
		headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
		body: JSON.stringify( { ...mail, from: env.MAIL_FROM, to: [ to ] } ),
	} );
	if ( ! r.ok ) console.error( 'resend', r.status, await r.text() );
	return r.ok;

}
