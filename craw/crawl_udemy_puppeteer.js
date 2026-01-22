#!/usr/bin/env node
/**
 * Udemy Course Crawler using Puppeteer
 * Fully renders the page to extract curriculum data
 */

const fs = require('fs').promises;

async function loadCookies(cookiesFile = 'cookies.txt') {
    try {
        const cookiesContent = await fs.readFile(cookiesFile, 'utf-8');
        const cookiesString = cookiesContent.trim();
        
        if (!cookiesString) return [];
        
        // Parse cookie string to Puppeteer format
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
        console.log('⚠️  No cookies file found, continuing without authentication');
        return [];
    }
}

async function extractCourseData(page) {
    // Wait for the page to fully load
    await page.waitForSelector('h1', { timeout: 10000 }).catch(() => {});
    
    // Wait a bit more for dynamic content
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Extract data from the page
    const courseData = await page.evaluate(() => {
        const data = {};

        // Try to get __NEXT_DATA__
        const nextDataScript = document.getElementById('__NEXT_DATA__');
        if (nextDataScript) {
            try {
                const nextData = JSON.parse(nextDataScript.textContent);
                data.nextData = nextData;
            } catch (e) {
                console.error('Failed to parse __NEXT_DATA__:', e);
            }
        }

        // Extract basic info from page
        const title = document.querySelector('h1[data-purpose="lead-title"], h1')?.textContent?.trim();
        const instructor = document.querySelector('[data-purpose="instructor-name-top"]')?.textContent?.trim();
        const rating = document.querySelector('[data-purpose="rating-number"]')?.textContent?.trim();
        
        data.basicInfo = {
            title,
            instructor,
            rating
        };

        // Try to find curriculum data
        const scripts = Array.from(document.querySelectorAll('script'));
        for (const script of scripts) {
            const content = script.textContent || '';
            
            // Look for curriculum in various formats
            if (content.includes('curriculum') && content.includes('sections')) {
                try {
                    // Try to extract JSON
                    const jsonMatch = content.match(/\{[\s\S]*"curriculum"[\s\S]*\}/);
                    if (jsonMatch) {
                        const parsed = JSON.parse(jsonMatch[0]);
                        if (parsed.curriculum || parsed.sections) {
                            data.curriculumSource = parsed;
                            break;
                        }
                    }
                } catch (e) {
                    // Continue
                }
            }
        }

        return data;
    });

    return courseData;
}

function parseCurriculum(rawData) {
    const curriculum = {
        total_sections: 0,
        total_lectures: 0,
        total_duration_seconds: 0,
        sections: []
    };

    if (!rawData) return curriculum;

    // Try to find sections in the data
    let sections = null;

    // Check nextData
    if (rawData.nextData) {
        const paths = [
            ['props', 'pageProps', 'course', 'curriculum', 'sections'],
            ['props', 'pageProps', 'course', 'curriculum'],
        ];

        for (const path of paths) {
            let current = rawData.nextData;
            let found = true;

            for (const key of path) {
                if (current && typeof current === 'object' && key in current) {
                    current = current[key];
                } else {
                    found = false;
                    break;
                }
            }

            if (found && current) {
                if (Array.isArray(current)) {
                    sections = current;
                    break;
                } else if (current.sections && Array.isArray(current.sections)) {
                    sections = current.sections;
                    break;
                }
            }
        }
    }

    // Check curriculumSource
    if (!sections && rawData.curriculumSource) {
        if (rawData.curriculumSource.curriculum?.sections) {
            sections = rawData.curriculumSource.curriculum.sections;
        } else if (rawData.curriculumSource.sections) {
            sections = rawData.curriculumSource.sections;
        }
    }

    // Process sections
    if (sections && Array.isArray(sections) && sections.length > 0) {
        curriculum.total_sections = sections.length;

        sections.forEach((section, index) => {
            const sectionData = {
                section_id: section.id || `section-${index}`,
                section_index: index + 1,
                title: section.title || section.object_index || '',
                description: section.description || '',
                lecture_count: 0,
                content_length_seconds: section.content_length || 0,
                lectures: []
            };

            // Process items (lectures)
            if (section.items && Array.isArray(section.items)) {
                sectionData.lecture_count = section.items.length;

                section.items.forEach((item, itemIndex) => {
                    const lectureData = {
                        lecture_id: item.id || `lecture-${itemIndex}`,
                        lecture_index: itemIndex + 1,
                        title: item.title || '',
                        type: item._class || item.type || 'lecture',
                        duration_seconds: 0,
                        is_free: item.is_free || false
                    };

                    // Parse duration
                    if (item.content_summary) {
                        const match = item.content_summary.match(/(\d+)min/);
                        if (match) {
                            lectureData.duration_seconds = parseInt(match[1]) * 60;
                        }
                    }

                    sectionData.lectures.push(lectureData);
                    curriculum.total_lectures++;
                    curriculum.total_duration_seconds += lectureData.duration_seconds;
                });
            }

            curriculum.sections.push(sectionData);
        });
    }

    return curriculum;
}

async function crawlUdemyCourse(url) {
    let browser = null;
    
    try {
        console.log('\n🚀 Starting Puppeteer...');
        
        const puppeteer = require('puppeteer');
        
        browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-web-security'
            ]
        });

        const page = await browser.newPage();
        
        // Set viewport
        await page.setViewport({ width: 1920, height: 1080 });

        // Load cookies
        const cookies = await loadCookies();
        if (cookies.length > 0) {
            await page.setCookie(...cookies);
        }

        // Set user agent
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        console.log(`\n🔍 Navigating to: ${url}`);
        
        // Navigate to the course page with extended timeout
        try {
            await page.goto(url, {
                waitUntil: 'domcontentloaded',
                timeout: 60000
            });
            console.log('✅ Page loaded');
        } catch (error) {
            console.log('⚠️  Navigation timeout, but page may have loaded partially');
        }
        
        // Wait for content to load
        await new Promise(resolve => setTimeout(resolve, 5000));

        // Extract data
        console.log('📊 Extracting course data...');
        const rawData = await extractCourseData(page);

        // Parse curriculum
        console.log('📚 Parsing curriculum...');
        const curriculum = parseCurriculum(rawData);

        // Build course object
        const courseData = {
            course_id: url.match(/\/course\/([^/?]+)/)?.[1] || 'unknown',
            url: url,
            title: rawData.basicInfo?.title || 'Unknown',
            instructor: {
                name: rawData.basicInfo?.instructor || 'Unknown'
            },
            rating: {
                score: parseFloat(rawData.basicInfo?.rating) || 0
            },
            curriculum: curriculum,
            crawled_at: new Date().toISOString()
        };

        console.log(`\n✅ Extraction complete:`);
        console.log(`   Title: ${courseData.title}`);
        console.log(`   Sections: ${curriculum.total_sections}`);
        console.log(`   Lectures: ${curriculum.total_lectures}`);

        return courseData;

    } catch (error) {
        console.error(`\n❌ Error: ${error.message}`);
        throw error;
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

async function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`
Udemy Course Crawler with Puppeteer

Usage:
  node crawl_udemy_puppeteer.js <URL> [output.json]

Example:
  node crawl_udemy_puppeteer.js "https://www.udemy.com/course/the-complete-web-development-bootcamp/" output.json

Note: 
  - Requires puppeteer to be installed: npm install puppeteer
  - Uses cookies.txt for authentication if available
        `);
        process.exit(0);
    }

    const url = args[0];
    const outputFile = args[1] || 'udemy_course_puppeteer.json';

    try {
        const courseData = await crawlUdemyCourse(url);
        
        // Save to file
        await fs.writeFile(
            outputFile,
            JSON.stringify(courseData, null, 2),
            'utf-8'
        );
        
        console.log(`\n💾 Saved to: ${outputFile}`);
        
    } catch (error) {
        console.error('Failed to crawl course:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { crawlUdemyCourse };
