import os
import json
import time
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
CACHE_FILE = 'feed_cache.json'
CACHE_EXPIRY = 3600  # 1 hour in seconds

def parse_feed_xml(xml_content):
    root = ET.fromstring(xml_content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        date = title_el.text if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated = updated_el.text if updated_el is not None else ""
        
        link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else ""
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        
        h3s = soup.find_all('h3')
        if h3s:
            for index, h3 in enumerate(h3s):
                update_type = h3.get_text().strip()
                sibling_content = []
                curr = h3.next_sibling
                while curr and curr.name != 'h3':
                    sibling_content.append(str(curr))
                    curr = curr.next_sibling
                
                content_str = "".join(sibling_content).strip()
                
                # Standardize types (capitalize, e.g. Feature, Issue, Deprecation)
                update_type = update_type.strip().capitalize()
                
                date_slug = date.lower().replace(',', '').replace(' ', '-')
                type_slug = update_type.lower().replace(' ', '-')
                update_id = f"{date_slug}-{type_slug}-{index}"
                
                entries.append({
                    'id': update_id,
                    'date': date,
                    'updated': updated,
                    'link': link,
                    'type': update_type,
                    'content': content_str
                })
        else:
            date_slug = date.lower().replace(',', '').replace(' ', '-')
            update_id = f"{date_slug}-general-0"
            entries.append({
                'id': update_id,
                'date': date,
                'updated': updated,
                'link': link,
                'type': 'General',
                'content': str(soup)
            })
            
    return entries

def get_feed_data(force_refresh=False):
    now = time.time()
    
    # Check if cache exists and is not expired
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)
                if now - cache_data.get('timestamp', 0) < CACHE_EXPIRY:
                    # Append cache age metadata to response
                    entries = cache_data.get('entries', [])
                    for e in entries:
                        e['cached_at'] = cache_data.get('timestamp', 0)
                    return entries, False
        except Exception as e:
            # Fallback to fetching live if cache fails
            pass
            
    # Fetch live
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=15)
    response.raise_for_status()
    
    entries = parse_feed_xml(response.content)
    
    # Save to cache
    try:
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump({
                'timestamp': now,
                'entries': entries
            }, f, indent=2, ensure_ascii=False)
    except Exception as e:
        pass
        
    for e in entries:
        e['cached_at'] = now
        
    return entries, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        entries, is_live = get_feed_data(force_refresh=refresh)
        return jsonify({
            'success': True,
            'source': 'live' if is_live else 'cache',
            'count': len(entries),
            'entries': entries
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
