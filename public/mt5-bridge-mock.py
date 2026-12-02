#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
BFX AURUM v22 - MT5 Live Bridge Mock (Testing Mode)
محاكاة الجسر للاختبار بدون MT5 الحقيقي
"""

import json
import time
import threading
import urllib.request
import urllib.error
import random
import sys
from datetime import datetime, timedelta

# الإعدادات
DEFAULT_URL = "http://localhost:3000"
TOKEN = "bfx-aurum-mt5-v1"
SYMBOL = "XAUUSD.m"

def mock_push(url: str, payload: dict):
    """محاكاة دفع البيانات إلى البوت"""
    data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    req = urllib.request.Request(
        url.rstrip("/") + "/api/mt5/ingest",
        data=data,
        headers={"Content-Type": "application/json", "x-bfx-token": TOKEN},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        print(f"[!] خطأ في الإرسال: {e}")
        return None

def mock_account_info():
    """محاكاة معلومات الحساب"""
    return {
        "login": 2002191205,
        "server": "JustMarkets-Demo",
        "currency": "USD",
        "leverage": 3000,
        "name": "JustMarkets Client",
        "company": "Just Global Markets Ltd.",
        "balance": 245.31,
        "equity": 245.31,
        "margin": 0,
        "marginFree": 245.31,
        "marginLevel": 0,
        "profit": 0
    }

def mock_symbol_info_tick():
    """محاكاة نبضة سعر"""
    base_price = 3650 + random.uniform(-5, 5)
    return {
        "bid": base_price,
        "ask": base_price + 0.26,
        "time": int(time.time() * 1000)
    }

def mock_rates_from_history(tf, count=100):
    """محاكاة شموع تاريخية"""
    base_time = int(time.time() * 1000) - (count * get_tf_minutes(tf) * 60 * 1000)
    rates = []
    
    for i in range(count):
        t = base_time + (i * get_tf_minutes(tf) * 60 * 1000)
        base_price = 3650 + (i * 0.1) + random.uniform(-2, 2)
        
        rate = {
            "time": t,
            "open": base_price,
            "high": base_price + random.uniform(0, 3),
            "low": base_price - random.uniform(0, 3),
            "tick_volume": random.randint(100, 1000)
        }
        rate["close"] = base_price + random.uniform(-1, 1)
        rates.append(rate)
    
    return rates

def get_tf_minutes(tf):
    """دقائق كل فريم"""
    tf_map = {
        "1m": 1, "5m": 5, "15m": 15, "30m": 30,
        "1h": 60, "4h": 240, "1d": 1440,
        "1w": 10080, "1M": 43200
    }
    return tf_map.get(tf, 60)

def generate_candle_payload(tf, rates):
    """إنشاء حمولة شمعة"""
    if not rates:
        return None
    
    latest = rates[-1]
    return {
        "symbol": SYMBOL,
        "tf": tf,
        "rates": rates,
        "count": len(rates),
        "start": rates[0]["time"],
        "end": latest["time"],
        "oldest": rates[0]["time"],
        "newest": latest["time"]
    }

def mock_live_worker(url, acc):
    """محاكاة البث الحي"""
    print("[i] بدء البث الحي...")
    
    tf_counts = {
        "1m": 1440, "5m": 288, "15m": 96, "30m": 48,
        "1h": 24, "4h": 6, "1d": 1, "1w": 1, "1M": 1
    }
    
    while True:
        # إرسال نبضة سعر
        tick = mock_symbol_info_tick()
        tick_payload = {
            "symbol": SYMBOL,
            "tick": tick,
            "time": tick["time"]
        }
        
        result = mock_push(url, tick_payload)
        if result:
            print(f"[✓] نبضة السعر: {tick['bid']:.2f} -> {result.get('pushes', 0)}")
        
        # إرسال شموع كل دقيقة
        for tf, count in tf_counts.items():
            rates = mock_rates_from_history(tf, count)
            candle_payload = generate_candle_payload(tf, rates)
            
            if candle_payload:
                result = mock_push(url, candle_payload)
                if result:
                    print(f"[✓] شموع {tf}: {count} -> {result.get('pushes', 0)}")
        
        # الانتظار
        time.sleep(2)

def main():
    import argparse
    
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--url", default=DEFAULT_URL, help="عنوان موقع البوت")
    ap.add_argument("--interval", type=int, default=2, help="الفاصل بالثواني بين كل دفعة")
    
    args = ap.parse_args()
    interval = max(1, int(args.interval))
    
    print("=" * 60)
    print("  BFX AURUM v22 - MT5 Live Bridge Mock (Testing Mode)")
    print("  محاكاة الجسر للاختبار بدون MT5 الحقيقي")
    print("  الوجهة / Target:", args.url)
    print("=" * 60)
    
    # محاكاة معلومات الحساب
    acc = mock_account_info()
    print(f"[OK] الحساب: {acc['login']} — {acc['server']} — {acc['currency']}")
    print(f"[OK] الرصيد الحقيقي: {acc['balance']:.2f} {acc['currency']}")
    print(f"[OK] رمز الذهب: {SYMBOL}")
    
    # بدء البث الحي
    print("[i] بدء البث الحي المحاكى...")
    mock_live_worker(args.url, acc)

if __name__ == "__main__":
    main()