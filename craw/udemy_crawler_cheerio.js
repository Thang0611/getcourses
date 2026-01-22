#!/usr/bin/env node
/**
 * Udemy Course Crawler - Node.js với Cheerio
 * Không dùng Selenium, sử dụng Cheerio để parse HTML
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;
const path = require('path');

class UdemyCheerioCrawler {
    constructor(options = {}) {
        this.maxConcurrent = options.maxConcurrent || 5;
        this.delay = options.delay || 1000; // milliseconds
        this.timeout = options.timeout || 30000;
        this.cookiesFile = options.cookiesFile || 'cookies.txt';
        
        this.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
        };
        
        // Load cookies if file exists
        this.cookies = null;
    }

    /**
     * Load cookies từ file
     */
    async loadCookies() {
        try {
            const cookiesContent = await fs.readFile(this.cookiesFile, 'utf-8');
            const cookiesString = cookiesContent.trim();
            
            if (cookiesString) {
                this.cookies = cookiesString;
                this.headers['Cookie'] = cookiesString;
                
                // Đếm số cookies (silent check)
                const cookieCount = cookiesString.split(';').filter(c => c.trim()).length;
                
                return true;
            }
        } catch (error) {
            // Silent fail - không log để chạy mượt hơn
        }
        return false;
    }

    /**
     * Trích xuất course ID từ URL
     */
    extractCourseId(url) {
        const match = url.match(/\/course\/([^/?]+)/);
        return match ? match[1] : url.split('/').pop().split('?')[0];
    }

    /**
     * Trích xuất dữ liệu JSON từ script tags
     */
    extractJsonData($) {
        const jsonData = {};

        // Tìm JSON-LD
        $('script[type="application/ld+json"]').each((i, elem) => {
            try {
                const data = JSON.parse($(elem).html());
                if (data['@type'] === 'Course') {
                    jsonData.jsonLd = data;
                } else {
                    if (!jsonData.otherJsonLd) jsonData.otherJsonLd = [];
                    jsonData.otherJsonLd.push(data);
                }
            } catch (e) {
                // Ignore parse errors
            }
        });

        // Tìm __NEXT_DATA__ từ script tag có id (cách chính xác nhất)
        const nextDataScript = $('script#__NEXT_DATA__').html();
        if (nextDataScript) {
            try {
                const data = JSON.parse(nextDataScript);
                if (!jsonData.windowData) jsonData.windowData = [];
                jsonData.windowData.push(data);
                // Đánh dấu đã tìm thấy __NEXT_DATA__
                jsonData.hasNextData = true;
            } catch (e) {
                // Ignore parse errors
            }
        }

        // Tìm window.udemy hoặc __NEXT_DATA__ trong các script tags khác
        $('script').each((i, elem) => {
            const scriptContent = $(elem).html();
            if (!scriptContent) return;
            
            // Debug: Log script tags lớn có chứa curriculum
            if (scriptContent.length > 100000 && scriptContent.includes('curriculum') && scriptContent.includes('sections')) {
                // Đây có thể là script chứa curriculum data
                // Thử parse như JSON trước
                try {
                    const data = JSON.parse(scriptContent);
                    if (data.curriculum || data.sections || (data.props && data.props.pageProps)) {
                        if (!jsonData.windowData) jsonData.windowData = [];
                        jsonData.windowData.push(data);
                        return; // Đã tìm thấy, không cần tìm tiếp
                    }
                } catch (e) {
                    // Không phải JSON thuần, sẽ xử lý ở dưới
                }
            }

            // Tìm __NEXT_DATA__ - thường là object lớn, cần match toàn bộ
            if (scriptContent.includes('__NEXT_DATA__') && !$(elem).attr('id')) {
                // Tìm từ "{" sau __NEXT_DATA__ đến "}" cuối cùng
                const nextDataMatch = scriptContent.match(/__NEXT_DATA__\s*=\s*({[\s\S]*?})(?:\s*;|\s*$)/);
                if (nextDataMatch) {
                    try {
                        const data = JSON.parse(nextDataMatch[1]);
                        if (!jsonData.windowData) jsonData.windowData = [];
                        jsonData.windowData.push(data);
                    } catch (e) {
                        // Ignore parse errors
                    }
                }
            }

            // Tìm window.udemy
            const patterns = [
                /window\.udemy\s*=\s*({.+?});/s,
                /udemy\.course\s*=\s*({.+?});/s,
            ];

            patterns.forEach(pattern => {
                const matches = scriptContent.match(pattern);
                if (matches) {
                    try {
                        const data = JSON.parse(matches[1]);
                        if (!jsonData.windowData) jsonData.windowData = [];
                        jsonData.windowData.push(data);
                    } catch (e) {
                        // Ignore parse errors
                    }
                }
            });
            
            // Tìm __next_f.push format (Next.js payload)
            if (scriptContent.includes('__next_f') && scriptContent.includes('curriculum')) {
                const pushStart = 'self.__next_f.push([1,"';
                const pushIdx = scriptContent.indexOf(pushStart);
                
                if (pushIdx >= 0) {
                    const jsonStart = pushIdx + pushStart.length;
                    // Tìm "])" từ cuối về trước (vì JSON string rất dài)
                    const pushEnd = scriptContent.lastIndexOf('"])', scriptContent.length);
                    
                    if (pushEnd > jsonStart) {
                        try {
                            // Extract JSON string
                            let jsonString = scriptContent.substring(jsonStart, pushEnd);
                            
                            // Unescape: JavaScript string unescape
                            // Thay thế các escape sequences
                            jsonString = jsonString
                                .replace(/\\"/g, '"')
                                .replace(/\\\\/g, '\\')
                                .replace(/\\n/g, '\n')
                                .replace(/\\r/g, '\r')
                                .replace(/\\t/g, '\t')
                                .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
                            
                            // Next.js format: "22:[\"$\",\"$L24\",null,{...actual JSON...}]"
                            // Tìm JSON object thực tế sau "null,"
                            const nullIdx = jsonString.indexOf('null,{');
                            if (nullIdx >= 0) {
                                const objStart = nullIdx + 'null,'.length;
                                // Tìm }] cuối cùng
                                const objEnd = jsonString.lastIndexOf('}]');
                                if (objEnd > objStart) {
                                    const actualJsonStr = jsonString.substring(objStart, objEnd);
                                    try {
                                        const data = JSON.parse(actualJsonStr);
                                        
                                        // Tìm curriculum trong nested structure
                                        const findCurriculum = (obj, depth = 0) => {
                                            if (depth > 10) return null;
                                            if (typeof obj !== 'object' || obj === null) return null;
                                            
                                            // Check direct properties
                                            if (obj.curriculum && obj.curriculum.sections && Array.isArray(obj.curriculum.sections)) {
                                                return obj.curriculum;
                                            }
                                            if (obj.sections && Array.isArray(obj.sections) && obj.sections.length > 0 && obj.sections[0].items) {
                                                return obj;
                                            }
                                            
                                            // Recursive search
                                            for (const key in obj) {
                                                if (typeof obj[key] === 'object' && obj[key] !== null) {
                                                    const found = findCurriculum(obj[key], depth + 1);
                                                    if (found) return found;
                                                }
                                            }
                                            
                                            return null;
                                        };
                                        
                                        const curriculum = findCurriculum(data);
                                        if (curriculum && curriculum.sections && curriculum.sections.length > 0) {
                                            // Wrap trong course object để tương thích với extractCurriculum
                                            const courseData = {
                                                course: {
                                                    curriculum: curriculum
                                                }
                                            };
                                            if (!jsonData.windowData) jsonData.windowData = [];
                                            jsonData.windowData.push(courseData);
                                        }
                                    } catch (e) {
                                        // Parse error - continue
                                    }
                                }
                            }
                        } catch (e) {
                            // Parse error - continue
                        }
                    }
                }
            }
            
            // Tìm curriculum data trong script tags lớn chứa cả "curriculum" và "sections"
            if (scriptContent.length > 10000 && 
                scriptContent.includes('curriculum') && 
                scriptContent.includes('sections') &&
                scriptContent.includes('"items"')) {
                
                // Thử parse toàn bộ script content như JSON (nếu là JSON)
                try {
                    const data = JSON.parse(scriptContent);
                    if (data.curriculum || data.sections || (data.props && data.props.pageProps)) {
                        if (!jsonData.windowData) jsonData.windowData = [];
                        jsonData.windowData.push(data);
                    }
                } catch (e) {
                    // Không phải JSON thuần, thử tìm JSON object trong script
                    // Tìm pattern: { ... "curriculum": { ... "sections": [...] ... } ... }
                    const curriculumIdx = scriptContent.indexOf('"curriculum"');
                    if (curriculumIdx > 0) {
                        // Tìm object bắt đầu
                        let start = curriculumIdx;
                        while (start > 0 && scriptContent[start] !== '{') {
                            start--;
                        }
                        
                        if (scriptContent[start] === '{') {
                            // Tìm object kết thúc
                            let end = start + 1;
                            let depth = 1;
                            let inString = false;
                            let escapeNext = false;
                            
                            while (end < scriptContent.length && depth > 0) {
                                const char = scriptContent[end];
                                
                                if (escapeNext) {
                                    escapeNext = false;
                                } else if (char === '\\') {
                                    escapeNext = true;
                                } else if (char === '"' && !escapeNext) {
                                    inString = !inString;
                                } else if (!inString) {
                                    if (char === '{') depth++;
                                    if (char === '}') depth--;
                                }
                                
                                end++;
                            }
                            
                            if (depth === 0) {
                                try {
                                    const objStr = scriptContent.substring(start, end);
                                    const data = JSON.parse(objStr);
                                    if (data.curriculum || data.sections) {
                                        if (!jsonData.windowData) jsonData.windowData = [];
                                        jsonData.windowData.push(data);
                                    }
                                } catch (e) {
                                    // Ignore parse errors
                                }
                            }
                        }
                    }
                }
            }
        });

        return jsonData;
    }

    /**
     * Trích xuất curriculum từ __NEXT_DATA__ hoặc window.udemy
     */
    extractCurriculum(jsonData) {
        const curriculum = {
            total_sections: 0,
            total_lectures: 0,
            total_duration_seconds: 0,
            sections: []
        };

        // Helper function để tìm nested object
        const findNested = (obj, keys) => {
            let current = obj;
            for (const key of keys) {
                if (current && typeof current === 'object' && key in current) {
                    current = current[key];
                } else {
                    return null;
                }
            }
            return current;
        };

        // Tìm curriculum trong windowData (__NEXT_DATA__)
        if (jsonData.windowData && Array.isArray(jsonData.windowData)) {
            for (const data of jsonData.windowData) {
                // Thử nhiều đường dẫn khác nhau
                const paths = [
                    ['props', 'pageProps', 'course', 'curriculum', 'sections'],
                    ['props', 'pageProps', 'course', 'curriculum'],
                    ['props', 'pageProps', 'course'],
                    ['props', 'pageProps'],
                    ['course', 'curriculum', 'sections'],
                    ['course', 'curriculum'],
                    ['curriculum', 'sections'],
                    ['curriculum'],
                    ['sections']
                ];

                let sections = null;
                let contentCounts = null;
                let courseData = null;

                for (const path of paths) {
                    const found = findNested(data, path);
                    if (found) {
                        if (Array.isArray(found)) {
                            sections = found;
                            break;
                        } else if (found.sections && Array.isArray(found.sections)) {
                            sections = found.sections;
                            if (found.contentCounts) {
                                contentCounts = found.contentCounts;
                            }
                            break;
                        } else if (found.curriculum) {
                            // Tìm curriculum object
                            if (found.curriculum.sections && Array.isArray(found.curriculum.sections)) {
                                sections = found.curriculum.sections;
                                if (found.curriculum.contentCounts) {
                                    contentCounts = found.curriculum.contentCounts;
                                }
                                break;
                            }
                        } else if (found.contentCounts) {
                            contentCounts = found.contentCounts;
                        } else if (path[path.length - 1] === 'course' && found.curriculum) {
                            // Course object có curriculum
                            courseData = found;
                        }
                    }
                }
                
                // Nếu tìm thấy course object, thử extract từ đó
                if (!sections && courseData && courseData.curriculum) {
                    if (courseData.curriculum.sections && Array.isArray(courseData.curriculum.sections)) {
                        sections = courseData.curriculum.sections;
                        if (courseData.curriculum.contentCounts) {
                            contentCounts = courseData.curriculum.contentCounts;
                        }
                    }
                }

                if (sections && Array.isArray(sections)) {
                    curriculum.total_sections = sections.length;
                    
                    sections.forEach((section, sectionIndex) => {
                        const sectionData = {
                            section_id: section.id || String(sectionIndex),
                            section_index: sectionIndex + 1,
                            title: section.title || '',
                            description: section.description || '',
                            type: section.type || 'COURSE_SECTION',
                            lecture_count: section.lectureCount || 0,
                            content_length_seconds: section.contentLength || 0,
                            lectures: []
                        };

                        // Extract lectures trong section
                        if (section.items && Array.isArray(section.items)) {
                            section.items.forEach((lecture, lectureIndex) => {
                                const lectureData = {
                                    lecture_id: lecture.id || String(lectureIndex),
                                    lecture_index: lectureIndex + 1,
                                    title: lecture.title || '',
                                    type: lecture.type || 'LECTURE',
                                    duration_seconds: lecture.durationInSeconds || 0,
                                    is_previewable: lecture.isPreviewable || false,
                                    thumbnail: lecture.thumbnail || lecture.images?.thumbnail || null,
                                    url_landing: lecture.urlLanding || '',
                                    url_enroll: lecture.urlAutoEnroll || '',
                                    ai_summary: lecture.aiSummary || null
                                };

                                sectionData.lectures.push(lectureData);
                                curriculum.total_lectures++;
                                curriculum.total_duration_seconds += lectureData.duration_seconds;
                            });
                        }

                        curriculum.sections.push(sectionData);
                    });

                    // Nếu đã tìm thấy, dừng lại
                    if (curriculum.sections.length > 0) {
                        return curriculum;
                    }
                }

                // Cập nhật từ contentCounts nếu có
                if (contentCounts) {
                    curriculum.total_lectures = contentCounts.lecturesCount || curriculum.total_lectures;
                }
            }
        }

        return curriculum;
    }

    /**
     * Trích xuất từ JSON-LD
     */
    extractFromJsonLd(jsonLd) {
        if (!jsonLd || jsonLd['@type'] !== 'Course') return {};

        const data = {};
        data.title = jsonLd.name || '';
        data.description = jsonLd.description || '';

        // Provider (Instructor)
        if (jsonLd.provider) {
            data.instructorName = jsonLd.provider.name || '';
            data.instructorUrl = jsonLd.provider.url || '';
        }

        // AggregateRating
        if (jsonLd.aggregateRating) {
            data.ratingScore = jsonLd.aggregateRating.ratingValue;
            data.ratingCount = jsonLd.aggregateRating.reviewCount;
        }

        data.courseCode = jsonLd.courseCode || '';
        data.educationalLevel = jsonLd.educationalLevel || '';

        return data;
    }

    /**
     * Trích xuất từ HTML
     */
    extractFromHtml($) {
        const data = {};

        // Title
        const titleSelectors = [
            'h1[data-purpose="course-title"]',
            'h1.ud-heading-xl',
            'h1',
            '[data-purpose="course-title"]',
        ];

        for (const selector of titleSelectors) {
            const element = $(selector).first();
            if (element.length) {
                data.title = element.text().trim();
                break;
            }
        }

        // Instructor
        const instructorSelectors = [
            '[data-purpose="instructor-name"]',
            '.instructor-name',
            'a[href*="/user/"]',
            'a[href*="/instructor/"]',
        ];

        for (const selector of instructorSelectors) {
            const element = $(selector).first();
            if (element.length) {
                data.instructorName = element.text().trim();
                if (element.is('a')) {
                    const href = element.attr('href') || '';
                    data.instructorUrl = href.startsWith('http') 
                        ? href 
                        : `https://www.udemy.com${href}`;
                }
                break;
            }
        }

        // Rating
        const ratingSelectors = [
            '[data-purpose="rating-number"]',
            '.rating-number',
            '[class*="rating"]',
        ];

        for (const selector of ratingSelectors) {
            const element = $(selector).first();
            if (element.length) {
                const text = element.text().trim();
                const match = text.match(/(\d+\.?\d*)/);
                if (match) {
                    data.ratingScore = parseFloat(match[1]);
                    break;
                }
            }
        }

        // Rating count và Students từ text
        const pageText = $.text();
        const reviewMatch = pageText.match(/(\d+)\s*(?:reviews?|đánh giá|ratings?)/i);
        if (reviewMatch) {
            data.ratingCount = parseInt(reviewMatch[1]);
        }

        const studentsMatch = pageText.match(/(\d+)\s*(?:students?|học viên|enrolled)/i);
        if (studentsMatch) {
            data.students = parseInt(studentsMatch[1]);
        }

        // Description
        const descSelectors = [
            '[data-purpose="course-description"]',
            '.course-description',
            '[data-purpose="course-headline"]',
        ];

        for (const selector of descSelectors) {
            const element = $(selector).first();
            if (element.length) {
                if (selector.includes('headline')) {
                    data.descriptionShort = element.text().trim();
                } else {
                    data.descriptionFull = element.text().trim();
                }
            }
        }

        // Content info
        const lectureMatch = pageText.match(/(\d+)\s*(?:bài|lectures?|lessons?)/i);
        if (lectureMatch) {
            data.lectures = parseInt(lectureMatch[1]);
        }

        const hoursMatch = pageText.match(/(\d+(?:\.\d+)?)\s*(?:giờ|hours?)/i);
        if (hoursMatch) {
            data.videoHours = parseFloat(hoursMatch[1]);
        }

        // Metadata
        const langMatch = pageText.match(/(?:language|ngôn ngữ)[:：]\s*([^\n]+)/i);
        if (langMatch) {
            data.language = langMatch[1].trim();
        }

        const subMatch = pageText.match(/(?:subtitle|phụ đề)[:：]\s*([^\n]+)/i);
        if (subMatch) {
            data.subtitles = subMatch[1].trim().split(/[,，]/).map(s => s.trim());
        }

        const levelMatch = pageText.match(/(?:level|cấp độ)[:：]\s*([^\n]+)/i);
        if (levelMatch) {
            data.level = levelMatch[1].trim();
        }

        const updateMatch = pageText.match(/(?:updated|cập nhật)[:：]\s*([^\n]+)/i);
        if (updateMatch) {
            data.lastUpdated = updateMatch[1].trim();
        }

        // Price
        $('[class*="price"], [data-purpose*="price"]').each((i, elem) => {
            const text = $(elem).text().trim();
            const priceMatch = text.match(/[\$€£¥]?\s*(\d+(?:[.,]\d+)?)/);
            if (priceMatch) {
                const price = parseFloat(priceMatch[1].replace(',', '.'));
                if (!data.currentPrice) {
                    data.currentPrice = price;
                } else {
                    data.originalPrice = price;
                }
            }
        });

        // Free check
        if (pageText.toLowerCase().includes('free') || 
            $('[class*="free"]').length > 0) {
            data.isFree = true;
        }

        return data;
    }

    /**
     * Crawl một khóa học
     */
    async crawlCourse(url) {
        try {
            // Load cookies nếu chưa load
            if (!this.cookies) {
                await this.loadCookies();
            }

            // Dynamic import got-scraping (ESM module)
            const { gotScraping } = await import('got-scraping');

            // Sử dụng got-scraping giống như server để tránh 403
            const response = await gotScraping({
                url: url,
                method: 'GET',
                http2: true, // Bật HTTP2 để giống trình duyệt thật
                headerGeneratorOptions: {
                    browsers: [{ name: 'chrome', minVersion: 110 }],
                    devices: ['desktop'],
                    operatingSystems: ['windows'],
                },
                headers: {
                    'Cookie': this.cookies || '',
                    'Referer': url,
                    'Accept-Language': 'en-US,en;q=0.9,vi-VN;q=0.8,vi;q=0.7',
                    'Cache-Control': 'no-cache',
                    'Upgrade-Insecure-Requests': '1',
                },
                https: { rejectUnauthorized: false },
                retry: { limit: 0 }, // Tắt retry mặc định để tự handle
                timeout: { request: this.timeout }
            });

            // Kiểm tra status code
            if (response.statusCode === 403) {
                throw new Error(`403 Forbidden - Udemy đang chặn requests`);
            } else if (response.statusCode === 404) {
                throw new Error(`404 Not Found - Không tìm thấy khóa học`);
            } else if (response.statusCode >= 400) {
                throw new Error(`HTTP ${response.statusCode} - ${response.statusMessage || 'Error'}`);
            }

            // Kiểm tra nếu bị redirect về login
            if (response.url && (response.url.includes('login') || response.url.includes('sso'))) {
                throw new Error(`Redirected to login - Cookies có thể đã hết hạn`);
            }

            const $ = cheerio.load(response.body);
            const courseId = this.extractCourseId(url);

            // Trích xuất từ JSON-LD
            const jsonData = this.extractJsonData($);
            let jsonLdInfo = {};
            if (jsonData.jsonLd) {
                jsonLdInfo = this.extractFromJsonLd(jsonData.jsonLd);
            }

            // Trích xuất từ HTML
            const htmlInfo = this.extractFromHtml($);

            // Trích xuất curriculum (sections và lectures)
            let curriculum = this.extractCurriculum(jsonData);
            
            // Fallback: Tìm trực tiếp trong windowData nếu extractCurriculum không tìm thấy
            if (curriculum.total_sections === 0 && jsonData.windowData && jsonData.windowData.length > 0) {
                const findNested = (obj, keys) => {
                    let current = obj;
                    for (const key of keys) {
                        if (current && typeof current === 'object' && key in current) {
                            current = current[key];
                        } else {
                            return null;
                        }
                    }
                    return current;
                };
                
                // Thử tất cả các paths có thể
                const allPaths = [
                    ['props', 'pageProps', 'course', 'curriculum', 'sections'],
                    ['props', 'pageProps', 'course', 'curriculum'],
                    ['props', 'pageProps', 'course'],
                ];
                
                for (const dataObj of jsonData.windowData) {
                    for (const path of allPaths) {
                        const found = findNested(dataObj, path);
                        if (found && typeof found === 'object') {
                            // Kiểm tra nếu có curriculum
                            if (found.curriculum?.sections && Array.isArray(found.curriculum.sections)) {
                                const sections = found.curriculum.sections;
                                curriculum.total_sections = sections.length;
                                
                                sections.forEach((section, idx) => {
                                    const sectionData = {
                                        section_id: section.id || String(idx),
                                        section_index: idx + 1,
                                        title: section.title || '',
                                        description: section.description || '',
                                        type: section.type || 'COURSE_SECTION',
                                        lecture_count: section.lectureCount || (section.items?.length || 0),
                                        content_length_seconds: section.contentLength || 0,
                                        lectures: []
                                    };
                                    
                                    if (section.items && Array.isArray(section.items)) {
                                        section.items.forEach((lecture, lidx) => {
                                            sectionData.lectures.push({
                                                lecture_id: lecture.id || String(lidx),
                                                lecture_index: lidx + 1,
                                                title: lecture.title || '',
                                                type: lecture.type || 'LECTURE',
                                                duration_seconds: lecture.durationInSeconds || 0,
                                                is_previewable: lecture.isPreviewable || false,
                                                ai_summary: lecture.aiSummary || null
                                            });
                                            curriculum.total_lectures++;
                                            curriculum.total_duration_seconds += lecture.durationInSeconds || 0;
                                        });
                                    }
                                    
                                    curriculum.sections.push(sectionData);
                                });
                                
                                // Đã tìm thấy, break
                                break;
                            }
                        }
                    }
                    if (curriculum.sections.length > 0) break;
                }
            }
            
            // Debug: Log nếu có windowData nhưng không tìm thấy curriculum
            if (curriculum.total_sections === 0 && jsonData.windowData && jsonData.windowData.length > 0) {
                // Thử tìm trong tất cả các paths có thể
                const debugPaths = [
                    ['props', 'pageProps', 'course'],
                    ['props', 'pageProps'],
                    ['props'],
                ];
                
                for (const path of debugPaths) {
                    const findNested = (obj, keys) => {
                        let current = obj;
                        for (const key of keys) {
                            if (current && typeof current === 'object' && key in current) {
                                current = current[key];
                            } else {
                                return null;
                            }
                        }
                        return current;
                    };
                    
                    const found = findNested(jsonData.windowData[0], path);
                    if (found && typeof found === 'object') {
                        const keys = Object.keys(found);
                        if (keys.includes('curriculum') || keys.includes('sections')) {
                            // Tìm thấy, thử extract lại
                            if (found.curriculum?.sections) {
                                const sections = found.curriculum.sections;
                                curriculum.total_sections = sections.length;
                                sections.forEach((section, idx) => {
                                    const sectionData = {
                                        section_id: section.id || String(idx),
                                        section_index: idx + 1,
                                        title: section.title || '',
                                        description: section.description || '',
                                        type: section.type || 'COURSE_SECTION',
                                        lecture_count: section.lectureCount || (section.items?.length || 0),
                                        content_length_seconds: section.contentLength || 0,
                                        lectures: []
                                    };
                                    
                                    if (section.items && Array.isArray(section.items)) {
                                        section.items.forEach((lecture, lidx) => {
                                            sectionData.lectures.push({
                                                lecture_id: lecture.id || String(lidx),
                                                lecture_index: lidx + 1,
                                                title: lecture.title || '',
                                                type: lecture.type || 'LECTURE',
                                                duration_seconds: lecture.durationInSeconds || 0,
                                                is_previewable: lecture.isPreviewable || false
                                            });
                                            curriculum.total_lectures++;
                                            curriculum.total_duration_seconds += lecture.durationInSeconds || 0;
                                        });
                                    }
                                    
                                    curriculum.sections.push(sectionData);
                                });
                                break;
                            }
                        }
                    }
                }
            }
            
            // Kết hợp dữ liệu
            const courseData = {
                course_id: courseId,
                url: url,
                title: jsonLdInfo.title || htmlInfo.title,
                instructor: {
                    name: jsonLdInfo.instructorName || htmlInfo.instructorName,
                    url: jsonLdInfo.instructorUrl || htmlInfo.instructorUrl,
                },
                rating: {
                    score: jsonLdInfo.ratingScore || htmlInfo.ratingScore,
                    count: jsonLdInfo.ratingCount || htmlInfo.ratingCount,
                },
                students: htmlInfo.students,
                content: {
                    lectures: curriculum.total_lectures || htmlInfo.lectures,
                    video_hours: htmlInfo.videoHours || (curriculum.total_duration_seconds / 3600).toFixed(2),
                    resources: null,
                },
                description: {
                    short: htmlInfo.descriptionShort,
                    full: jsonLdInfo.description || htmlInfo.descriptionFull,
                    requirements: [],
                    target_audience: [],
                },
                metadata: {
                    language: htmlInfo.language,
                    subtitles: htmlInfo.subtitles || [],
                    level: htmlInfo.level || jsonLdInfo.educationalLevel,
                    last_updated: htmlInfo.lastUpdated,
                },
                pricing: {
                    original_price: htmlInfo.originalPrice,
                    current_price: htmlInfo.currentPrice,
                    currency: 'USD',
                    is_free: htmlInfo.isFree || false,
                },
                curriculum: curriculum,
                crawled_at: new Date().toISOString(),
            };

            return courseData;
        } catch (error) {
            // Silent error handling - chỉ log lỗi quan trọng
            const errorMessage = error.message || String(error);
            if (errorMessage.includes('403') || errorMessage.includes('Forbidden')) {
                console.error(`❌ ${url}: 403 Forbidden`);
            } else if (!errorMessage.includes('timeout') && !errorMessage.includes('ECONN')) {
                console.error(`❌ ${url}: ${errorMessage.substring(0, 100)}`);
            }
            return null;
        }
    }

    /**
     * Crawl nhiều khóa học với concurrency control
     */
    async crawlCourses(urls) {
        const results = [];
        const semaphore = this.maxConcurrent;
        let active = 0;

        const crawlWithSemaphore = async (url) => {
            // Wait if too many active requests
            while (active >= semaphore) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            active++;
            
            try {
                const data = await this.crawlCourse(url);
                if (data) {
                    results.push(data);
                    process.stdout.write(`✓ `); // Progress indicator
                } else {
                    process.stdout.write(`✗ `);
                }
                // Delay between requests
                await new Promise(resolve => setTimeout(resolve, this.delay));
            } catch (error) {
                process.stdout.write(`✗ `);
            } finally {
                active--;
            }
        };

        // Process all URLs with concurrency control
        const promises = urls.map(url => crawlWithSemaphore(url));
        await Promise.all(promises);

        return results;
    }

    /**
     * Lưu dữ liệu ra JSON
     */
    async saveToJson(data, filename = 'udemy_courses_cheerio.json') {
        await fs.writeFile(
            filename,
            JSON.stringify(data, null, 2),
            'utf-8'
        );
    }

    /**
     * Lưu dữ liệu ra CSV
     */
    async saveToCsv(data, filename = 'udemy_courses_cheerio.csv') {
        if (data.length === 0) return;

        const headers = [
            'course_id', 'url', 'title', 'instructor_name', 'instructor_url',
            'rating_score', 'rating_count', 'students', 'lectures', 'video_hours',
            'language', 'level', 'last_updated', 'current_price', 'is_free', 'crawled_at'
        ];

        const rows = data.map(course => [
            course.course_id || '',
            course.url || '',
            course.title || '',
            course.instructor?.name || '',
            course.instructor?.url || '',
            course.rating?.score || '',
            course.rating?.count || '',
            course.students || '',
            course.content?.lectures || '',
            course.content?.video_hours || '',
            course.metadata?.language || '',
            course.metadata?.level || '',
            course.metadata?.last_updated || '',
            course.pricing?.current_price || '',
            course.pricing?.is_free || '',
            course.crawled_at || '',
        ]);

        // Simple CSV format
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => {
                const str = String(cell);
                // Escape quotes and wrap in quotes if contains comma
                if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                    return `"${str.replace(/"/g, '""')}"`;
                }
                return str;
            }).join(','))
        ].join('\n');

        await fs.writeFile(filename, csvContent, 'utf-8');
    }
}

// Main function
async function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`
Udemy Course Crawler - Node.js với Cheerio

Cách sử dụng:
  node udemy_crawler_cheerio.js <URL1> [URL2] [URL3] ...
  node udemy_crawler_cheerio.js --file <file.txt>
  
Tùy chọn:
  --max-concurrent <n>    Số requests đồng thời (mặc định: 5)
  --delay <ms>            Delay giữa các request (mặc định: 1000ms)
  --cookies <file>        File chứa cookies (mặc định: cookies.txt)
  --output-json <file>    File JSON output (mặc định: udemy_courses_cheerio.json)
        `);
        process.exit(0);
    }

    const options = {
        maxConcurrent: 5,
        delay: 1000,
    };
    const urls = [];
    let outputJson = 'udemy_courses_cheerio.json';
    let inputFile = null;

    // Parse arguments
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--max-concurrent') {
            options.maxConcurrent = parseInt(args[++i]);
        } else if (args[i] === '--delay') {
            options.delay = parseInt(args[++i]);
        } else if (args[i] === '--output-json') {
            outputJson = args[++i];
        } else if (args[i] === '--file') {
            inputFile = args[++i];
        } else if (!args[i].startsWith('--')) {
            urls.push(args[i]);
        }
    }

    // Load URLs from file if specified
    if (inputFile) {
        const fileContent = await fs.readFile(inputFile, 'utf-8');
        const fileUrls = fileContent
            .split('\n')
            .map(line => line.trim())
            .filter(line => line && !line.startsWith('#'));
        
        urls.push(...fileUrls);
    }

    if (urls.length === 0) {
        console.error('❌ Không có URL nào để crawl!');
        process.exit(1);
    }

    process.stdout.write(`Crawling ${urls.length} course(s)... `);

    const crawler = new UdemyCheerioCrawler(options);
    await crawler.loadCookies();
    
    const startTime = Date.now();

    let courses;
    if (urls.length === 1) {
        courses = [await crawler.crawlCourse(urls[0])].filter(Boolean);
    } else {
        courses = await crawler.crawlCourses(urls);
    }

    const elapsed = (Date.now() - startTime) / 1000;

    if (courses.length > 0) {
        await crawler.saveToJson(courses, outputJson);
        console.log(`\n✅ Done: ${courses.length}/${urls.length} courses in ${elapsed.toFixed(1)}s → ${outputJson}`);
    } else {
        console.log(`\n❌ Failed: No courses crawled`);
    }
}

// Run if called directly
if (require.main === module) {
    main().catch(error => {
        console.error('Lỗi:', error);
        process.exit(1);
    });
}

module.exports = UdemyCheerioCrawler;
