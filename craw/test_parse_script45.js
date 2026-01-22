const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();

// Tìm vị trí "curriculum"
const curriculumStart = script.indexOf('"curriculum":');
console.log('curriculumStart:', curriculumStart);

if (curriculumStart >= 0) {
    // Tìm đến hết curriculum object
    let braceCount = 0;
    let inString = false;
    let escapeNext = false;
    let curriculumEnd = -1;
    let foundSections = false;
    
    for (let i = curriculumStart; i < script.length; i++) {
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
            if (char === '{') {
                braceCount++;
                if (script.substring(i, i+13) === '{"sections":') {
                    foundSections = true;
                    console.log('Found sections at position', i);
                }
            }
            if (char === '}') {
                braceCount--;
                if (braceCount === 0 && foundSections) {
                    curriculumEnd = i + 1;
                    console.log('Found curriculum end at position', curriculumEnd);
                    break;
                }
            }
        }
    }
    
    if (curriculumEnd > curriculumStart) {
        let curriculumJson = script.substring(curriculumStart, curriculumEnd);
        console.log('\nExtracted JSON length:', curriculumJson.length);
        console.log('First 500 chars:', curriculumJson.substring(0, 500));
        
        // Unescape
        curriculumJson = curriculumJson.replace(/\\"/g, '"')
                                      .replace(/\\n/g, '\n')
                                      .replace(/\\r/g, '\r')
                                      .replace(/\\t/g, '\t');
        
        try {
            const curriculumObj = JSON.parse('{' + curriculumJson + '}');
            console.log('\n✅ Parse thành công!');
            if (curriculumObj.curriculum && curriculumObj.curriculum.sections) {
                console.log(`Có ${curriculumObj.curriculum.sections.length} sections`);
                curriculumObj.curriculum.sections.forEach((s, i) => {
                    if (i < 3) console.log(`  Section ${i+1}: ${s.title}`);
                });
            }
        } catch (e) {
            console.log('❌ Parse lỗi:', e.message);
            console.log('Error at position:', e.message.match(/position (\d+)/));
        }
    } else {
        console.log('❌ Không tìm thấy curriculum end');
    }
}
