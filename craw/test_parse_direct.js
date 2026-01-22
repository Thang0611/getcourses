const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();

// Tìm "curriculum" (có thể không có quotes)
const curriculumPos = script.indexOf('curriculum');
console.log('curriculum position:', curriculumPos);

if (curriculumPos >= 0) {
    // Tìm từ vị trí này, tìm pattern "curriculum":{"sections":[
    const pattern = /"curriculum":\s*\{[^}]*"sections":\s*\[/;
    const match = script.substring(Math.max(0, curriculumPos - 50)).match(pattern);
    
    if (match) {
        console.log('✅ Tìm thấy pattern!');
        console.log('Match:', match[0].substring(0, 200));
        
        // Tìm từ vị trí match đến hết sections array
        const matchStart = curriculumPos - 50 + script.substring(Math.max(0, curriculumPos - 50)).indexOf(match[0]);
        console.log('Match start:', matchStart);
        
        // Tìm đến hết curriculum object
        let braceCount = 0;
        let inString = false;
        let escapeNext = false;
        let foundSections = false;
        let endPos = -1;
        
        for (let i = matchStart; i < script.length; i++) {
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
                    }
                }
                if (char === '}') {
                    braceCount--;
                    if (braceCount === 0 && foundSections) {
                        // Tìm đến "contentCounts" để chắc chắn
                        const remaining = script.substring(i);
                        if (remaining.includes('contentCounts')) {
                            endPos = i + 1;
                            break;
                        }
                    }
                }
            }
        }
        
        if (endPos > matchStart) {
            let jsonStr = script.substring(matchStart, endPos);
            console.log('\nExtracted JSON length:', jsonStr.length);
            
            // Unescape
            jsonStr = jsonStr.replace(/\\"/g, '"')
                            .replace(/\\n/g, '\n')
                            .replace(/\\r/g, '\r')
                            .replace(/\\t/g, '\t');
            
            try {
                const obj = JSON.parse('{' + jsonStr + '}');
                if (obj.curriculum && obj.curriculum.sections) {
                    console.log(`\n✅ Parse thành công! Có ${obj.curriculum.sections.length} sections`);
                }
            } catch (e) {
                console.log('❌ Parse lỗi:', e.message);
            }
        }
    } else {
        console.log('❌ Không tìm thấy pattern');
    }
}
