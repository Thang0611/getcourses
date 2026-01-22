#!/usr/bin/env node
/**
 * Debug script to save raw page data including HTML and __NEXT_DATA__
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

async function savePageData(url) {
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

        const cookies = await loadCookies();
        if (cookies.length > 0) {
            await page.setCookie(...cookies);
        }

        console.log(`🔍 Loading: ${url}`);
        
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await new Promise(resolve => setTimeout(resolve, 5000));

        console.log('📄 Extracting page data...');

        // Get full HTML
        const html = await page.content();
        await fs.writeFile('debug_page.html', html, 'utf-8');
        console.log('✅ Saved HTML to debug_page.html');

        // Extract __NEXT_DATA__
        const nextData = await page.evaluate(() => {
            const script = document.getElementById('__NEXT_DATA__');
            return script ? script.textContent : null;
        });

        if (nextData) {
            await fs.writeFile('debug_next_data.json', nextData, 'utf-8');
            console.log('✅ Saved __NEXT_DATA__ to debug_next_data.json');
            
            // Parse and pretty print
            try {
                const parsed = JSON.parse(nextData);
                await fs.writeFile('debug_next_data_pretty.json', JSON.stringify(parsed, null, 2), 'utf-8');
                console.log('✅ Saved formatted __NEXT_DATA__ to debug_next_data_pretty.json');
                
                // Check for curriculum
                const checkCurriculum = (obj, path = '') => {
                    if (!obj || typeof obj !== 'object') return;
                    
                    if ('curriculum' in obj) {
                        console.log(`\n📚 Found 'curriculum' at path: ${path}`);
                        console.log('   Keys:', Object.keys(obj.curriculum));
                    }
                    
                    if ('sections' in obj && Array.isArray(obj.sections)) {
                        console.log(`\n📋 Found 'sections' at path: ${path} (${obj.sections.length} items)`);
                    }
                    
                    for (const key in obj) {
                        if (typeof obj[key] === 'object') {
                            checkCurriculum(obj[key], path ? `${path}.${key}` : key);
                        }
                    }
                };
                
                checkCurriculum(parsed);
            } catch (e) {
                console.error('⚠️  Failed to parse __NEXT_DATA__:', e.message);
            }
        } else {
            console.log('⚠️  No __NEXT_DATA__ found');
        }

        console.log('\n✅ Done! Check the debug_*.* files for inspection.');

    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

const url = process.argv[2] || 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
savePageData(url).catch(console.error);
