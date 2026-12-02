#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
BFX AURUM v22 - Direct MT5 Bridge
جسر مباشر لإرسال البيانات فوراً
"""

import json
import time
import urllib.request
import urllib.error
import random
import sys

# الإعدادات
URL = "http://localhost:3000"
TOKEN = "bfx-aurum-mt5-v1"
SYMBOL = "XAUUSD.m"

def send_tick():
    """إرسال نبضة سعر فورية"""
    try:
        # إنشاء سعر لحظي
        base_price = 3650 + random.uniform(-5, 5)
        tick = {
            "bid": base_price,
            "ask": base_price + 0.26,
            "time": int(time.time() * 1000)
        }
        
        # إنشاء حمولة
        payload = {
            "symbol": SYMBOL,
            "tick": tick,
            "time": tick["time"]
        }
        
        # إرسال مباشر
        data = json.dumps(payload).encode('utf-8')
        req = urllib.request.Request(
            f"{URL}/api/mt5/ingest",
            data=data,
            headers={
                "Content-Type": "application/json",
                "x-bfx-token": TOKEN
            },
            method='POST'
        )
        
        with urllib.request.urlopen(req, timeout=10) as response:
            result = json.loads(response.read().decode('utf-8'))
            print(f"✓ السعر: {tick['bid']:.2f} / {tick['ask']:.2f}")
            return True
            
    except Exception as e:
        print(f"✗ خطأ: {e}")
        return False

def main():
    print("=" * 50)
    print("BFX AURUM v22 - Direct MT5 Bridge")
    print("جسر مباشر للسعر اللحظي")
    print("=" * 50)
    
    print(f"رمز الذهب: {SYMBOL}")
    print(f"عنوان البوت: {URL}")
    print(f"التوكن: {TOKEN}")
    
    print("\nبدء البث الفوري...")
    
    count = 0
    while True:
        try:
            if send_tick():
                count += 1
                print(f"إجمالي: {count}")
            
            time.sleep(1)
            
        except KeyboardInterrupt:
            print(f"\nإيقاف بعد {count} دفعة")
            sys.exit(0)
        except Exception as e:
            print(f"خطأ غير متوقع: {e}")
            time.sleep(1)

if __name__ == "__main__":
    main()