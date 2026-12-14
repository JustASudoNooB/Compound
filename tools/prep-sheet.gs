// Reference copy. Use the copy from Compound (Prep > Set up Google Sheet sync > Copy script):
// it has your private key filled in. A copy of this file needs SECRET set to that same key.
// Compound Prep → Google Sheet. Paste into Extensions → Apps Script of the sheet "Compound Prep Log".
// Free: runs on your own Google account. Writes only rows that carry this key.
var SECRET = 'REPLACE-WITH-THE-KEY-FROM-COMPOUND';
function doPost(e){
  var lock = LockService.getScriptLock();
  try{
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return out_({ ok:false, error:'wrong key' });
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(body.sheet || 'Log') || ss.insertSheet(body.sheet || 'Log');
    sh.getRange('A:A').setNumberFormat('@');
    var cols = body.columns || [];
    if (sh.getLastRow() === 0){ sh.appendRow(cols); sh.setFrozenRows(1); }
    var header = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
    cols.forEach(function(c){ if (header.indexOf(c) < 0){ header.push(c); sh.getRange(1, header.length).setValue(c); } });
    var n = sh.getLastRow() - 1;
    var dates = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(function(r){ return r[0]; }) : [];
    (body.rows || []).forEach(function(r){
      var row = header.map(function(h){ return r[h] == null ? '' : r[h]; });
      var i = dates.indexOf(String(r.date));
      if (i >= 0) sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
      else { sh.appendRow(row); dates.push(String(r.date)); }
    });
    return out_({ ok:true, n:(body.rows || []).length });
  }catch(err){ return out_({ ok:false, error:String(err) }); }
  finally{ try{ lock.releaseLock(); }catch(e){} }
}
function doGet(){ return out_({ ok:true, app:'compound-prep' }); }
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
