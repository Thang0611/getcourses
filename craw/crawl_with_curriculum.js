#!/usr/bin/env node
/**
 * Enhanced Udemy Course Crawler with Full Curriculum Extraction
 * Properly extracts course information and curriculum (sections and lectures)
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

class UdemyEnhancedCrawler {
    constructor(options = {}) {
        this.timeout = options.timeout || 30000;
        this.cookiesFile = options.cookiesFile || 'cookies.txt';
        
        this.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9,vi-VN;q=0.8,vi;q=0.7',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
        };
        
        this.cookies = null;
    }

    /**
     * Load cookies from file
     */
    async loadCookies() {
        try {
            const cookiesContent = await fs.readFile(this.cookiesFile, 'utf-8');
            const cookiesString = cookiesContent.trim();
            
            if (cookiesString) {
                this.cookies = cookiesString;
                this.headers['Cookie'] = cookiesString;
                return true;
            }
        } catch (error) {
            console.log('⚠️  No cookies file found, continuing without authentication');
        }
        return false;
    }

    /**
     * Extract course ID from URL
     */
    extractCourseId(url) {
        const match = url.match(/\/course\/([^/?]+)/);
        return match ? match[1] : url.split('/').pop().split('?')[0];
    }

    /**
     * Deep search for a key in nested object
     */
    deepSearch(obj, targetKey, maxDepth = 20, currentDepth = 0) {
        if (currentDepth > maxDepth) return null;
        if (!obj || typeof obj !== 'object') return null;

        if (targetKey in obj) {
            return obj[targetKey];
        }

        for (const key in obj) {
            if (typeof obj[key] === 'object') {
                const result = this.deepSearch(obj[key], targetKey, maxDepth, currentDepth + 1);
                if (result) return result;
            }
        }

        return null;
    }

    /**
     * Extract and parse all script tags containing JSON data
     */
    extractAllJsonData($) {
        const allData = [];

        // 1. Extract JSON-LD
        $('script[type="application/ld+json"]').each((i, elem) => {
            try {
                const data = JSON.parse($(elem).html());
                allData.push({ type: 'json-ld', data });
            } catch (e) {
                // Ignore parse errors
            }
        });

        // 2. Extract __NEXT_DATA__ from script tag with id
        const nextDataScript = $('script#__NEXT_DATA__').html();
        if (nextDataScript) {
            try {
                const data = JSON.parse(nextDataScript);
                allData.push({ type: '__NEXT_DATA__', data });
            } catch (e) {
                // Ignore parse errors
            }
        }

        // 3. Extract from other script tags
        $('script').each((i, elem) => {
            const scriptContent = $(elem).html();
            if (!scriptContent) return;

            // Skip if already processed via id
            if ($(elem).attr('id') === '__NEXT_DATA__') return;

            // Look for window.__NEXT_DATA__ assignments
            if (scriptContent.includes('__NEXT_DATA__')) {
                const match = scriptContent.match(/__NEXT_DATA__\s*=\s*({[\s\S]*?})(?:\s*;|\s*$)/);
                if (match) {
                    try {
                        const data = JSON.parse(match[1]);
                        allData.push({ type: '__NEXT_DATA__', data });
                    } catch (e) {
                        // Ignore parse errors
                    }
                }
            }

            // Look for self.__next_f.push format (Next.js streaming)
            if (scriptContent.includes('self.__next_f') && scriptContent.includes('curriculum')) {
                try {
                    // Extract the pushed data
                    const pushMatches = scriptContent.matchAll(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
                    for (const match of pushMatches) {
                        let jsonStr = match[1];
                        
                        // Unescape the string
                        jsonStr = jsonStr
                            .replace(/\\"/g, '"')
                            .replace(/\\\\/g, '\\')
                            .replace(/\\n/g, '\n')
                            .replace(/\\r/g, '\r')
                            .replace(/\\t/g, '\t');
                        
                        // Try to find JSON object in the string
                        const objMatch = jsonStr.match(/\{[\s\S]*"curriculum"[\s\S]*\}/);
                        if (objMatch) {
                            try {
                                const data = JSON.parse(objMatch[0]);
                                allData.push({ type: '__next_f', data });
                            } catch (e) {
                                // Continue to next
                            }
                        }
                    }
                } catch (e) {
                    // Ignore errors
                }
            }
        });

        return allData;
    }

    /**
     * Extract curriculum from parsed data
     */
    extractCurriculum(allData) {
        const curriculum = {
            total_sections: 0,
            total_lectures: 0,
            total_duration_seconds: 0,
            sections: []
        };

        // Try to find curriculum in all extracted data
        for (const { type, data } of allData) {
            // Search for curriculum in various paths
            const paths = [
                ['props', 'pageProps', 'course', 'curriculum', 'sections'],
                ['props', 'pageProps', 'course', 'curriculum'],
                ['curriculum', 'sections'],
                ['course', 'curriculum', 'sections'],
                ['sections']
            ];

            let sections = null;

            // Try each path
            for (const path of paths) {
                let current = data;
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

            // If not found via paths, try deep search
            if (!sections) {
                const curriculumObj = this.deepSearch(data, 'curriculum');
                if (curriculumObj && curriculumObj.sections && Array.isArray(curriculumObj.sections)) {
                    sections = curriculumObj.sections;
                }
            }

            // Process sections if found
            if (sections && Array.isArray(sections) && sections.length > 0) {
                curriculum.total_sections = sections.length;

                sections.forEach((section, sectionIndex) => {
                    const sectionData = {
                        section_id: section.id || `section-${sectionIndex}`,
                        section_index: sectionIndex + 1,
                        title: section.title || section.object_index || '',
                        description: section.description || '',
                        type: section._class || section.type || 'chapter',
                        lecture_count: section.lectureCount || section.num_items || 0,
                        content_length_seconds: section.contentLength || section.content_length || 0,
                        lectures: []
                    };

                    // Extract lectures from items
                    if (section.items && Array.isArray(section.items)) {
                        section.items.forEach((lecture, lectureIndex) => {
                            const lectureData = {
                                lecture_id: lecture.id || `lecture-${lectureIndex}`,
                                lecture_index: lectureIndex + 1,
                                title: lecture.title || '',
                                type: lecture._class || lecture.type || 'lecture',
                                duration_seconds: lecture.content_summary?.split(' ')[0] ? 
                                    this.parseDuration(lecture.content_summary) : 
                                    (lecture.asset?.time_estimation || 0),
                                is_free: lecture.is_free_preview || lecture.is_published || false,
                                object_index: lecture.object_index || lectureIndex
                            };

                            sectionData.lectures.push(lectureData);
                            curriculum.total_lectures++;
                            curriculum.total_duration_seconds += lectureData.duration_seconds;
                        });
                    }

                    curriculum.sections.push(sectionData);
                });

                // If found curriculum, return it
                if (curriculum.total_sections > 0) {
                    return curriculum;
                }
            }
        }

        return curriculum;
    }

    /**
     * Parse duration string to seconds (e.g., "5min" or "1hr 30min")
     */
    parseDuration(durationStr) {
        if (!durationStr) return 0;
        
        let totalSeconds = 0;
        const hourMatch = durationStr.match(/(\d+)\s*hr/);
        const minMatch = durationStr.match(/(\d+)\s*min/);
        const secMatch = durationStr.match(/(\d+)\s*sec/);
        
        if (hourMatch) totalSeconds += parseInt(hourMatch[1]) * 3600;
        if (minMatch) totalSeconds += parseInt(minMatch[1]) * 60;
        if (secMatch) totalSeconds += parseInt(secMatch[1]);
        
        return totalSeconds;
    }

    /**
     * Extract basic course info from HTML
     */
    extractBasicInfo($) {
        const info = {};

        // Title
        const titleSelectors = [
            'h1[data-purpose="lead-title"]',
            'h1.clp-lead__title',
            'h1',
        ];

        for (const selector of titleSelectors) {
            const element = $(selector).first();
            if (element.length) {
                info.title = element.text().trim();
                break;
            }
        }

        // Instructor
        info.instructor = $('[data-purpose="instructor-name-top"], a[href*="/user/"]').first().text().trim();

        // Rating
        const ratingText = $('[data-purpose="rating-number"], .udlite-heading-md').first().text().trim();
        const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
        if (ratingMatch) {
            info.rating_score = parseFloat(ratingMatch[1]);
        }

        // Number of ratings
        const pageText = $.text();
        const ratingsMatch = pageText.match(/\(?([\d,]+)\s*ratings?\)?/i);
        if (ratingsMatch) {
            info.rating_count = parseInt(ratingsMatch[1].replace(/,/g, ''));
        }

        // Students
        const studentsMatch = pageText.match(/([\d,]+)\s*students?/i);
        if (studentsMatch) {
            info.students_count = parseInt(studentsMatch[1].replace(/,/g, ''));
        }

        return info;
    }

    /**
     * Extract from JSON-LD
     */
    extractFromJsonLd(jsonLdData) {
        if (!jsonLdData || !jsonLdData.data) return {};

        const data = jsonLdData.data;
        if (data['@type'] !== 'Course') return {};

        return {
            title: data.name,
            description: data.description,
            instructor: data.provider?.name,
            rating_score: data.aggregateRating?.ratingValue,
            rating_count: data.aggregateRating?.reviewCount
        };
    }

    /**
     * Main crawl method
     */
    async crawlCourse(url) {
        try {
            console.log(`\n🔍 Crawling: ${url}`);

            // Load cookies if not loaded
            if (!this.cookies) {
                await this.loadCookies();
            }

            // Fetch the page using got-scraping
            const { gotScraping } = await import('got-scraping');

            const response = await gotScraping({
                url: url,
                method: 'GET',
                http2: true,
                headerGeneratorOptions: {
                    browsers: [{ name: 'chrome', minVersion: 110 }],
                    devices: ['desktop'],
                    operatingSystems: ['windows'],
                },
                headers: {
                    'Cookie': this.cookies || '',
                    'Referer': url,
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Cache-Control': 'no-cache',
                },
                https: { rejectUnauthorized: false },
                retry: { limit: 2 },
                timeout: { request: this.timeout }
            });

            if (response.statusCode !== 200) {
                throw new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`);
            }

            console.log('✅ Page fetched successfully');

            // Parse HTML
            const $ = cheerio.load(response.body);
            
            // Extract all JSON data from page
            console.log('📊 Extracting JSON data...');
            const allData = this.extractAllJsonData($);
            console.log(`   Found ${allData.length} JSON data sources`);

            // Extract course info
            const basicInfo = this.extractBasicInfo($);
            
            // Extract from JSON-LD
            const jsonLdData = allData.find(d => d.type === 'json-ld');
            const jsonLdInfo = jsonLdData ? this.extractFromJsonLd(jsonLdData) : {};

            // Extract curriculum
            console.log('📚 Extracting curriculum...');
            const curriculum = this.extractCurriculum(allData);
            
            if (curriculum.total_sections > 0) {
                console.log(`   ✅ Found ${curriculum.total_sections} sections with ${curriculum.total_lectures} lectures`);
            } else {
                console.log('   ⚠️  No curriculum data found (may require authentication)');
            }

            // Combine all information
            const courseData = {
                course_id: this.extractCourseId(url),
                url: url,
                title: jsonLdInfo.title || basicInfo.title || 'Unknown',
                instructor: {
                    name: jsonLdInfo.instructor || basicInfo.instructor || 'Unknown'
                },
                rating: {
                    score: jsonLdInfo.rating_score || basicInfo.rating_score || 0,
                    count: jsonLdInfo.rating_count || basicInfo.rating_count || 0
                },
                students: basicInfo.students_count || 0,
                description: jsonLdInfo.description || '',
                curriculum: curriculum,
                crawled_at: new Date().toISOString()
            };

            return courseData;

        } catch (error) {
            console.error(`❌ Error: ${error.message}`);
            return null;
        }
    }

    /**
     * Save data to JSON file
     */
    async saveToJson(data, filename) {
        await fs.writeFile(
            filename,
            JSON.stringify(data, null, 2),
            'utf-8'
        );
        console.log(`\n💾 Saved to: ${filename}`);
    }
}

// Main execution
async function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`
Udemy Enhanced Course Crawler

Usage:
  node crawl_with_curriculum.js <URL> [output.json]

Example:
  node crawl_with_curriculum.js "https://www.udemy.com/course/the-complete-web-development-bootcamp/" output.json
        `);
        process.exit(0);
    }

    const url = args[0];
    const outputFile = args[1] || 'udemy_course_detailed.json';

    const crawler = new UdemyEnhancedCrawler();
    const courseData = await crawler.crawlCourse(url);

    if (courseData) {
        await crawler.saveToJson(courseData, outputFile);
        
        // Print summary
        console.log('\n📋 Summary:');
        console.log(`   Title: ${courseData.title}`);
        console.log(`   Instructor: ${courseData.instructor.name}`);
        console.log(`   Rating: ${courseData.rating.score} (${courseData.rating.count} ratings)`);
        console.log(`   Students: ${courseData.students}`);
        console.log(`   Sections: ${courseData.curriculum.total_sections}`);
        console.log(`   Lectures: ${courseData.curriculum.total_lectures}`);
        console.log(`   Duration: ${Math.floor(courseData.curriculum.total_duration_seconds / 3600)}h ${Math.floor((courseData.curriculum.total_duration_seconds % 3600) / 60)}m`);
    } else {
        console.log('\n❌ Failed to crawl course');
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = UdemyEnhancedCrawler;
