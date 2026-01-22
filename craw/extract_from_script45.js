const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();

// Tìm "curriculum" và parse từ đó
const curriculumPos = script.indexOf('curriculum');
console.log('curriculum position:', curriculumPos);

if (curriculumPos >= 0) {
    // Tìm từ vị trí này, extract phần có chứa sections
    // Tìm pattern: {"sections":[...]}
    const sectionsStart = script.indexOf('"sections":', curriculumPos);
    console.log('sections position:', sectionsStart);
    
    if (sectionsStart >= 0) {
        // Tìm opening bracket của array
        let arrayStart = sectionsStart;
        for (let i = sectionsStart; i < script.length && i < sectionsStart + 20; i++) {
            if (script[i] === '[') {
                arrayStart = i;
                break;
            }
        }
        
        console.log('arrayStart:', arrayStart);
        
        // Đếm brackets để tìm closing bracket
        let bracketCount = 0;
        let inString = false;
        let escapeNext = false;
        let arrayEnd = -1;
        
        for (let i = arrayStart; i < script.length && i < arrayStart + 50000; i++) {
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
                if (char === '[') bracketCount++;
                if (char === ']') {
                    bracketCount--;
                    if (bracketCount === 0) {
                        arrayEnd = i + 1;
                        break;
                    }
                }
            }
        }
        
        if (arrayEnd > arrayStart) {
            let sectionsStr = script.substring(arrayStart, arrayEnd);
            console.log('\nExtracted sections array length:', sectionsStr.length);
            
            // Unescape
            sectionsStr = sectionsStr.replace(/\\"/g, '"')
                                     .replace(/\\n/g, '\n')
                                     .replace(/\\r/g, '\r')
                                     .replace(/\\t/g, '\t')
                                     .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
            
            try {
                const sections = JSON.parse(sectionsStr);
                console.log(`\n✅ Parse thành công! Có ${sections.length} sections`);
                sections.forEach((s, i) => {
                    if (i < 5) console.log(`  ${i+1}. ${s.title} (${s.items ? s.items.length : 0} lectures)`);
                });
                if (sections.length > 10) {
                    console.log(`  ... và ${sections.length - 5} sections nữa`);
                }
            } catch (e) {
                console.log('❌ Parse lỗi:', e.message);
                console.log('First 500 chars:', sectionsStr.substring(0, 500));
            }
        } else {
            console.log('❌ Không tìm thấy array end');
        }
    }
}
