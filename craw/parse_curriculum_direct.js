const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();

// Tìm "curriculum" và parse từ đó
const curriculumPos = script.indexOf('curriculum');
console.log('curriculum position:', curriculumPos);

if (curriculumPos >= 0) {
    // Tìm từ vị trí này về trước để tìm "course" hoặc bắt đầu object
    let startPos = curriculumPos;
    for (let i = curriculumPos; i >= 0 && i > curriculumPos - 100; i--) {
        if (script.substring(i, i+8) === '"course":') {
            startPos = i;
            break;
        }
    }
    
    console.log('Start position:', startPos);
    
    // Tìm đến hết course object (có chứa curriculum)
    let braceCount = 0;
    let inString = false;
    let escapeNext = false;
    let endPos = -1;
    let foundContentCounts = false;
    
    for (let i = startPos; i < script.length && i < startPos + 50000; i++) {
        const char = script[i];
        
        if (escapeNext) {
            escapeNext = false;
            continue;
        }
        
        if (char === '\\') {
            escapeNext = true;
            continue;
        }
        
        if (char === '"') {
            inString = !inString;
            continue;
        }
        
        if (!inString) {
            if (char === '{') braceCount++;
            if (char === '}') {
                braceCount--;
                // Kiểm tra có "contentCounts" gần đây không
                const checkStr = script.substring(Math.max(0, i-50), i+1);
                if (checkStr.includes('contentCounts') && braceCount === 0) {
                    foundContentCounts = true;
                }
                // Nếu đã đóng hết và có contentCounts
                if (braceCount === 0 && foundContentCounts) {
                    endPos = i + 1;
                    break;
                }
            }
        }
    }
    
    if (endPos > startPos) {
        let jsonStr = script.substring(startPos, endPos);
        console.log('\nExtracted JSON length:', jsonStr.length);
        console.log('First 300 chars:', jsonStr.substring(0, 300));
        
        // Unescape
        jsonStr = jsonStr.replace(/\\"/g, '"')
                        .replace(/\\n/g, '\n')
                        .replace(/\\r/g, '\r')
                        .replace(/\\t/g, '\t')
                        .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
        
        try {
            const obj = JSON.parse('{' + jsonStr + '}');
            console.log('\n✅ Parse thành công!');
            if (obj.course && obj.course.curriculum && obj.course.curriculum.sections) {
                const sections = obj.course.curriculum.sections;
                console.log(`Có ${sections.length} sections`);
                sections.forEach((s, i) => {
                    console.log(`  ${i+1}. ${s.title} (${s.items ? s.items.length : 0} lectures)`);
                });
            } else {
                console.log('Keys:', Object.keys(obj));
                if (obj.course) console.log('Course keys:', Object.keys(obj.course));
            }
        } catch (e) {
            console.log('❌ Parse lỗi:', e.message);
            console.log('Error at char:', e.message.match(/position (\d+)/));
        }
    } else {
        console.log('❌ Không tìm thấy end position');
        console.log('Brace count:', braceCount);
        console.log('Found contentCounts:', foundContentCounts);
    }
}
