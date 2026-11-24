/**
 * เช็กอินรอบโลก — ตัวเก็บข้อมูลใน Google Drive
 * เก็บไฟล์ไว้ในโฟลเดอร์ "เช็กอินรอบโลก" ใน Drive ของคุณ:
 *   data.json        ข้อมูลเช็กอินทั้งหมด (ประเทศ จังหวัด สิ่งมหัศจรรย์ คำบรรยายรูป)
 *   photos/          รูปทุกรูป
 *   backups/         สำเนา data.json วันละ 1 ไฟล์
 *
 * 1) เปลี่ยน SECRET ด้านล่างเป็นรหัสของคุณเอง
 * 2) Deploy > New deployment > Web app
 *    Execute as: Me   ·   Who has access: Anyone
 * 3) คัดลอกลิงก์ที่ลงท้ายด้วย /exec ไปวางในแอป พร้อมรหัสเดียวกัน
 */
const SECRET = 'เปลี่ยนเป็นรหัสของคุณ';
const FOLDER = 'เช็กอินรอบโลก';

function doGet() {
  return out_({ ok: true, app: 'been' });
}

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.key !== SECRET) return out_({ ok: false, error: 'รหัสไม่ถูกต้อง' });
    switch (q.action) {
      case 'ping':
        folder_();
        return out_({ ok: true });

      case 'load': {
        const f = dataFile_();
        return out_({ ok: true, data: f ? JSON.parse(f.getBlob().getDataAsString()) : null });
      }

      case 'save': {
        const text = JSON.stringify(q.data);
        const f = dataFile_();
        if (f) f.setContent(text);
        else folder_().createFile('data.json', text, 'application/json');
        dailyBackup_(text);
        return out_({ ok: true });
      }

      case 'upload': {
        const blob = Utilities.newBlob(
          Utilities.base64Decode(q.data),
          q.mime || 'image/jpeg',
          q.name || 'photo-' + Date.now() + '.jpg'
        );
        const file = sub_('photos').createFile(blob);
        if (q.desc) file.setDescription(String(q.desc));
        return out_({ ok: true, id: file.getId() });
      }

      case 'photo': {
        const file = photoFile_(q.id);
        const b = file.getBlob();
        return out_({ ok: true, mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) });
      }

      case 'delete': {
        photoFile_(q.id).setTrashed(true);
        return out_({ ok: true });
      }

      default:
        return out_({ ok: false, error: 'ไม่รู้จักคำสั่ง ' + q.action });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}

function sub_(name) {
  const parent = folder_();
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function dataFile_() {
  const it = folder_().getFilesByName('data.json');
  return it.hasNext() ? it.next() : null;
}

// Only files inside the app's photos folder can be read or deleted.
function photoFile_(id) {
  const file = DriveApp.getFileById(String(id));
  const photosId = sub_('photos').getId();
  const parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === photosId) return file;
  }
  throw new Error('ไม่พบรูปนี้ในโฟลเดอร์ของแอป');
}

function dailyBackup_(text) {
  const day = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const name = 'data-' + day + '.json';
  const backups = sub_('backups');
  const it = backups.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(text);
  else backups.createFile(name, text, 'application/json');
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
