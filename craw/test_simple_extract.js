const fs = require('fs');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');

// Tìm tất cả các section titles trong HTML
const sectionTitles = html.match(/"title":\s*"Bài \d+:[^"]+"/g);
console.log(`Tìm thấy ${sectionTitles ? sectionTitles.length : 0} section titles trong HTML`);

if (sectionTitles) {
    sectionTitles.forEach((title, i) => {
        if (i < 5) console.log(`  ${i+1}. ${title.substring(0, 80)}`);
    });
}

// Tìm script tag có nhiều section titles nhất
const cheerio = require('cheerio');
const $ = cheerio.load(html);

let maxSections = 0;
let bestScriptIndex = -1;

$('script').each((i, elem) => {
    const content = $(elem).html();
    if (content) {
        const count = (content.match(/"title":\s*"Bài \d+:/g) || []).length;
        if (count > maxSections) {
            maxSections = count;
            bestScriptIndex = i;
        }
    }
});

console.log(`\nScript ${bestScriptIndex} có ${maxSections} section titles`);

if (bestScriptIndex >= 0) {
    const script = $('script').eq(bestScriptIndex).html();
    
    // Tìm tất cả section objects bằng cách tìm pattern "id":"...","title":"Bài X:"
    const sectionPattern = /"id":\s*"[^"]+",\s*"title":\s*"Bài \d+:[^"]+"/g;
    const sectionMatches = script.match(sectionPattern);
    console.log(`Tìm thấy ${sectionMatches ? sectionMatches.length : 0} section objects`);
    
    // Thử tìm sections array
    const sectionsArrayMatch = script.match(/"sections":\s*\[([\s\S]{500,100000})\]/);
    if (sectionsArrayMatch) {
        console.log(`\n✅ Tìm thấy sections array! Length: ${sectionsArrayMatch[1].length}`);
        
        // Đếm số sections bằng cách đếm "id"
        const sectionIds = sectionsArrayMatch[1].match(/"id":\s*"[^"]+"/g);
        console.log(`Có ${sectionIds ? sectionIds.length : 0} sections trong array`);
    }
}
