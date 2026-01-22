const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();
console.log('Script 45 length:', script.length);

// Tìm __next_f.push patterns
const nextFMatches = script.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
console.log(`\nTìm thấy ${nextFMatches ? nextFMatches.length : 0} __next_f.push entries`);

if (nextFMatches) {
    // Tìm entry có chứa "course" và "curriculum"
    for (let i = 0; i < nextFMatches.length; i++) {
        const match = nextFMatches[i];
        const stringMatch = match.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
        if (stringMatch) {
            let jsonString = stringMatch[1];
            
            // Unescape
            jsonString = jsonString.replace(/\\"/g, '"')
                                 .replace(/\\\\/g, '\\')
                                 .replace(/\\n/g, '\n');
            
            if (jsonString.includes('"course"') && jsonString.includes('"curriculum"')) {
                console.log(`\n✅ Entry ${i} có course và curriculum!`);
                console.log(`Length: ${jsonString.length}`);
                
                // Đếm sections
                const sectionCount = (jsonString.match(/"id":\s*"[^"]+"/g) || []).length;
                console.log(`Có khoảng ${sectionCount} IDs`);
                
                // Kiểm tra có Bài 15
                const hasBai15 = jsonString.includes('Bài 15:');
                console.log(`Có Bài 15: ${hasBai15}`);
                
                // Thử parse
                try {
                    const data = JSON.parse(jsonString);
                    console.log('✅ Parse thành công!');
                    console.log('Keys:', Object.keys(data).slice(0, 10));
                    
                    // Tìm curriculum
                    const findCurriculum = (obj, path = []) => {
                        if (typeof obj !== 'object' || obj === null) return null;
                        if (obj.curriculum && obj.curriculum.sections) return { path, data: obj.curriculum };
                        if (obj.course && obj.course.curriculum) return { path: [...path, 'course'], data: obj.course.curriculum };
                        for (const key in obj) {
                            if (typeof obj[key] === 'object') {
                                const found = findCurriculum(obj[key], [...path, key]);
                                if (found) return found;
                            }
                        }
                        return null;
                    };
                    
                    const curriculum = findCurriculum(data);
                    if (curriculum) {
                        console.log(`\n✅ Tìm thấy curriculum tại path: ${curriculum.path.join(' -> ')}`);
                        console.log(`Có ${curriculum.data.sections ? curriculum.data.sections.length : 0} sections`);
                    }
                } catch (e) {
                    console.log('❌ Parse lỗi:', e.message);
                }
                
                break;
            }
        }
    }
}
