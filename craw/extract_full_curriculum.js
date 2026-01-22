#!/usr/bin/env node
/**
 * Extract Full Curriculum from Udemy Course Page
 * Clicks to expand all sections and extracts lecture titles and durations
 */

const fs = require('fs').promises;

async function loadCookies(cookiesFile = 'cookies.txt') {
    try {
        const cookiesContent = await fs.readFile(cookiesFile, 'utf-8');
        const cookiesString = cookiesContent.trim();
        
        if (!cookiesString) return [];
        
        const cookies = [];
        const pairs = cookiesString.split(';');
        
        for (const pair of pairs) {
            const [name, ...valueParts] = pair.trim().split('=');
            if (name && valueParts.length > 0) {
                cookies.push({
                    name: name.trim(),
                    value: valueParts.join('=').trim(),
                    domain: '.udemy.com',
                    path: '/'
                });
            }
        }
        
        console.log(`✅ Loaded ${cookies.length} cookies`);
        return cookies;
    } catch (error) {
        console.log('⚠️  No cookies found');
        return [];
    }
}

async function extractFullCurriculum(url) {
    const puppeteer = require('puppeteer');
    let browser = null;
    
    try {
        console.log('\n🚀 Starting browser...');
        
        browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--ignore-certificate-errors',
                '--ignore-certificate-errors-spki-list'
            ]
        });

        const page = await browser.newPage();
        await page.setViewport({ width: 1920, height: 1080 });
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        const cookies = await loadCookies();
        if (cookies.length > 0) {
            await page.setCookie(...cookies);
        }

        console.log(`\n🔍 Loading course page: ${url}`);
        
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => {
            console.log('   Page loaded (with some timeout)');
        });

        // Wait for page to load
        await new Promise(resolve => setTimeout(resolve, 3000));

        console.log('\n📚 Looking for curriculum section...');

        // Try to find and click "Show more" or "View all sections" button
        const expandButtons = [
            'button[data-purpose="expand-toggle"]',
            'button:has-text("Show more")',
            'button:has-text("Show all")',
            '[data-purpose="course-curriculum"] button',
            '.show-more-module--toggle-button',
            '[class*="show-more"] button',
            '[class*="expand"] button'
        ];

        for (const selector of expandButtons) {
            try {
                const elements = await page.$$(selector);
                console.log(`   Found ${elements.length} elements matching: ${selector}`);
                
                for (const element of elements) {
                    try {
                        await element.click();
                        await new Promise(resolve => setTimeout(resolve, 500));
                    } catch (e) {
                        // Button might not be clickable
                    }
                }
            } catch (e) {
                // Selector not found, try next one
            }
        }

        // Wait for content to load
        await new Promise(resolve => setTimeout(resolve, 2000));

        console.log('\n🔎 Extracting curriculum data...');

        // Extract curriculum from the page
        const curriculum = await page.evaluate(() => {
            const sections = [];
            
            // Try multiple selector strategies
            const sectionSelectors = [
                '[data-purpose="course-curriculum"] [data-purpose="curriculum-section"]',
                '[class*="curriculum"] [class*="section"]',
                '.curriculum-item-view',
                '[class*="section-container"]'
            ];

            let sectionElements = [];
            for (const selector of sectionSelectors) {
                sectionElements = Array.from(document.querySelectorAll(selector));
                if (sectionElements.length > 0) {
                    console.log(`Found ${sectionElements.length} sections with selector: ${selector}`);
                    break;
                }
            }

            // If no sections found via specific selectors, try parsing from text
            if (sectionElements.length === 0) {
                // Look for accordion-style sections
                const accordions = document.querySelectorAll('[class*="accordion"]');
                if (accordions.length > 0) {
                    sectionElements = Array.from(accordions);
                }
            }

            let sectionIndex = 0;
            for (const sectionElement of sectionElements) {
                const section = {
                    section_index: ++sectionIndex,
                    title: '',
                    lectures: []
                };

                // Try to get section title
                const titleSelectors = [
                    '[data-purpose="section-title"]',
                    '.section-title',
                    'h3', 'h4',
                    '[class*="title"]'
                ];

                for (const sel of titleSelectors) {
                    const titleEl = sectionElement.querySelector(sel);
                    if (titleEl && titleEl.textContent.trim()) {
                        section.title = titleEl.textContent.trim();
                        break;
                    }
                }

                // Get lectures within this section
                const lectureSelectors = [
                    '[data-purpose="curriculum-item"]',
                    '[class*="curriculum-item"]',
                    '[class*="lecture"]',
                    'li'
                ];

                let lectureElements = [];
                for (const sel of lectureSelectors) {
                    lectureElements = Array.from(sectionElement.querySelectorAll(sel));
                    if (lectureElements.length > 0) break;
                }

                let lectureIndex = 0;
                for (const lectureEl of lectureElements) {
                    const lecture = {
                        lecture_index: ++lectureIndex,
                        title: '',
                        duration: ''
                    };

                    // Get lecture title
                    const titleEl = lectureEl.querySelector('[data-purpose="item-title"], .item-title, [class*="title"]');
                    if (titleEl) {
                        lecture.title = titleEl.textContent.trim();
                    } else {
                        lecture.title = lectureEl.textContent.trim().split('\n')[0];
                    }

                    // Get duration
                    const durationEl = lectureEl.querySelector('[data-purpose="duration"], .duration, [class*="duration"]');
                    if (durationEl) {
                        lecture.duration = durationEl.textContent.trim();
                    } else {
                        // Try to extract duration from text (format: "5:27", "10:32", etc.)
                        const durationMatch = lectureEl.textContent.match(/(\d{1,2}:\d{2})/);
                        if (durationMatch) {
                            lecture.duration = durationMatch[1];
                        }
                    }

                    if (lecture.title) {
                        section.lectures.push(lecture);
                    }
                }

                if (section.title || section.lectures.length > 0) {
                    sections.push(section);
                }
            }

            return { sections, totalFound: sections.length };
        });

        console.log(`\n✅ Extracted ${curriculum.totalFound} sections`);

        // If no curriculum found via DOM, try to parse from __NEXT_DATA__
        if (curriculum.totalFound === 0) {
            console.log('\n🔄 Trying to extract from __NEXT_DATA__...');
            
            const nextData = await page.evaluate(() => {
                const script = document.getElementById('__NEXT_DATA__');
                if (!script) return null;
                
                try {
                    return JSON.parse(script.textContent);
                } catch (e) {
                    return null;
                }
            });

            if (nextData) {
                const parsedCurriculum = parseCurriculumFromNextData(nextData);
                if (parsedCurriculum.sections.length > 0) {
                    curriculum.sections = parsedCurriculum.sections;
                    curriculum.totalFound = parsedCurriculum.sections.length;
                    console.log(`   ✅ Found ${curriculum.totalFound} sections from __NEXT_DATA__`);
                }
            }
        }

        return curriculum;

    } catch (error) {
        console.error(`\n❌ Error: ${error.message}`);
        throw error;
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

function parseCurriculumFromNextData(nextData) {
    const curriculum = { sections: [] };
    
    // Navigate through the data structure
    const findNested = (obj, path) => {
        let current = obj;
        for (const key of path) {
            if (current && typeof current === 'object' && key in current) {
                current = current[key];
            } else {
                return null;
            }
        }
        return current;
    };

    // Try multiple paths
    const paths = [
        ['props', 'pageProps', 'course', 'curriculum', 'sections'],
        ['props', 'pageProps', 'course', 'curriculum'],
    ];

    let sections = null;
    for (const path of paths) {
        const found = findNested(nextData, path);
        if (found) {
            if (Array.isArray(found)) {
                sections = found;
                break;
            } else if (found.sections && Array.isArray(found.sections)) {
                sections = found.sections;
                break;
            }
        }
    }

    if (sections && Array.isArray(sections)) {
        sections.forEach((section, idx) => {
            const sectionData = {
                section_index: idx + 1,
                title: section.title || section.object_index || `Section ${idx + 1}`,
                description: section.description || '',
                lectures: []
            };

            if (section.items && Array.isArray(section.items)) {
                section.items.forEach((item, itemIdx) => {
                    const lecture = {
                        lecture_index: itemIdx + 1,
                        title: item.title || '',
                        duration: formatDuration(item.content_summary || ''),
                        type: item._class || 'lecture',
                        is_free: item.is_free || false
                    };
                    sectionData.lectures.push(lecture);
                });
            }

            curriculum.sections.push(sectionData);
        });
    }

    return curriculum;
}

function formatDuration(contentSummary) {
    if (!contentSummary) return '';
    
    // Extract minutes from "5min" or "1hr 30min"
    const hourMatch = contentSummary.match(/(\d+)\s*hr/);
    const minMatch = contentSummary.match(/(\d+)\s*min/);
    
    let totalMinutes = 0;
    if (hourMatch) totalMinutes += parseInt(hourMatch[1]) * 60;
    if (minMatch) totalMinutes += parseInt(minMatch[1]);
    
    if (totalMinutes === 0) return '';
    
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    
    if (hours > 0) {
        return `${hours}:${mins.toString().padStart(2, '0')}`;
    } else {
        return `${mins}:00`;
    }
}

async function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`
Extract Full Curriculum from Udemy Course

Usage:
  node extract_full_curriculum.js <URL> [output.json]

Example:
  node extract_full_curriculum.js "https://www.udemy.com/course/the-complete-web-development-bootcamp/" curriculum.json
        `);
        process.exit(0);
    }

    const url = args[0];
    const outputFile = args[1] || 'full_curriculum.json';

    try {
        const curriculum = await extractFullCurriculum(url);
        
        // Save to file
        await fs.writeFile(
            outputFile,
            JSON.stringify(curriculum, null, 2),
            'utf-8'
        );
        
        console.log(`\n💾 Saved to: ${outputFile}`);
        
        // Print summary
        console.log('\n📊 Summary:');
        console.log(`   Total sections: ${curriculum.sections.length}`);
        let totalLectures = 0;
        curriculum.sections.forEach(section => {
            totalLectures += section.lectures.length;
        });
        console.log(`   Total lectures: ${totalLectures}`);
        
        // Print first few lectures as sample
        if (curriculum.sections.length > 0 && curriculum.sections[0].lectures.length > 0) {
            console.log('\n📝 Sample lectures:');
            const firstSection = curriculum.sections[0];
            console.log(`   Section: ${firstSection.title}`);
            firstSection.lectures.slice(0, 5).forEach(lecture => {
                console.log(`      ${lecture.title} - ${lecture.duration}`);
            });
        }
        
    } catch (error) {
        console.error('Failed to extract curriculum:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { extractFullCurriculum };
