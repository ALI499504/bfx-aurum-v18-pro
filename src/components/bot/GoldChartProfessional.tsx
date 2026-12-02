'use client';

// شارت XAUUSD — احترافي وجميل باستخدام Lightweight Charts
import { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickData, LineData, IChartApi, ISeriesApi, CrosshairMode, Time } from 'lightweight-charts';

interface ChartCandle { t: number; o: number; h: number; l: number; c: number; v?: number }

// مخططات ميتاتريدر 5 الرسمية
export type Mt5SchemeId = 'green' | 'yellow' | 'blackOnWhite' | 'colorOnWhite';

export const MT5_SCHEMES: Record<Mt5SchemeId, any> = {
  green: {
    id: 'green',
    name: 'Green on Black',
    bg: '#000000',
    fg: '#c8c8c8',
    grid: '#282828',
    axis: '#3a3a3a',
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow on Black',
    bg: '#000000',
    fg: '#c8c8c8',
    grid: '#282828',
    axis: '#3a3a3a',
  },
  blackOnWhite: {
    id: 'blackOnWhite',
    name: 'Black on White',
    bg: '#ffffff',
    fg: '#000000',
    grid: '#c0c0c0',
    axis: '#a0a0a0',
  },
  colorOnWhite: {
    id: 'colorOnWhite',
    name: 'Color on White',
    bg: '#ffffff',
    fg: '#000000',
    grid: '#c0c0c0',
    axis: '#a0a0a0',
  },
};

export const MT5_SCHEME_ORDER: Mt5SchemeId[] = ['green', 'yellow', 'blackOnWhite', 'colorOnWhite'];

export default function GoldChartProfessional() {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const bidLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const [currentTF, setCurrentTF] = useState<string>('5m');
  const [hoveredPrice, setHoveredPrice] = useState<number | null>(null);

  // إنشاء البيانات الوهمية للشموع
  const generateCandles = (count: number, intervalMinutes: number): CandlestickData<Time>[] => {
    const data: CandlestickData<Time>[] = [];
    const now = Math.floor(Date.now() / 1000);
    let basePrice = 3650;

    for (let i = 0; i < count; i++) {
      const time = (now - (count - i) * intervalMinutes * 60) as Time;

      // إنشاء شموع واقعية
      const open = basePrice + (Math.random() - 0.5) * 10;
      const close = open + (Math.random() - 0.5) * 10;
      const high = Math.max(open, close) + Math.random() * 5;
      const low = Math.min(open, close) - Math.random() * 5;

      data.push({
        time,
        open,
        high,
        low,
        close,
      });

      basePrice = close;
    }

    return data;
  };

  // تحميل البيانات حسب الفريم الزمني
  const loadData = () => {
    if (!chartRef.current || !candlestickSeriesRef.current || !bidLineRef.current || !volumeSeriesRef.current) return;

    const intervalMinutes = parseInt(currentTF) * 5;
    const candleData = generateCandles(200, intervalMinutes);

    // تحديث سلسلة الشموع
    candlestickSeriesRef.current.setData(candleData);

    // تحديث سطر Bid
    const bidData: LineData<Time>[] = candleData.map(d => ({
      time: d.time,
      value: d.close,
    }));
    bidLineRef.current.setData(bidData);

    // تحديث سلسلة الحجم
    const volumeData = candleData.map(d => ({
      time: d.time,
      value: Math.random() * 1000,
      color: d.close >= d.open ? '#26a69a' : '#ef5350'
    }));
    volumeSeriesRef.current.setData(volumeData);

    // تحديث النطاق
    chartRef.current.timeScale().fitContent();
  };

  // تهيئة الشارت
  useEffect(() => {
    if (!chartContainerRef.current) return;

    // إنشاء الشارت
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: '#0a0e17' },
        textColor: '#a0aec0',
      },
      grid: {
        vertLines: { color: 'rgba(42, 46, 57, 0.5)' },
        horzLines: { color: 'rgba(42, 46, 57, 0.5)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#787b86',
          width: 1,
          style: 2,
          labelBackgroundColor: '#2962ff',
        },
        horzLine: {
          color: '#787b86',
          width: 1,
          style: 2,
          labelBackgroundColor: '#2962ff',
        },
      },
      rightPriceScale: {
        borderColor: 'rgba(42, 46, 57, 0.8)',
        scaleMargins: {
          top: 0.1,
          bottom: 0.7,
        },
      },
      leftPriceScale: {
        borderColor: 'rgba(42, 46, 57, 0.8)',
        scaleMargins: {
          top: 0.1,
          bottom: 0.7,
        },
      },
      timeScale: {
        borderColor: 'rgba(42, 46, 57, 0.8)',
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        mouseWheel: true,
        pinch: true,
      },
    });

    chartRef.current = chart;

    // إنشاء سلسلة الشموع
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderUpColor: '#26a69a',
      borderDownColor: '#ef5350',
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
      borderVisible: true,
      wickVisible: true,
      priceLineWidth: 1,
    });

    candlestickSeriesRef.current = candlestickSeries;

    // إنشاء سطر Bid
    const bidLine = chart.addLineSeries({
      color: '#4299e1',
      lineWidth: 2,
      lineStyle: 0,
      priceScaleId: 'right',
    });

    bidLineRef.current = bidLine;

    // إنشاء سلسلة الحجم
    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: 'left',
    });

    volumeSeriesRef.current = volumeSeries;

    // تحميل البيانات
    loadData();

    // الاستماع لتغيير الفريم
    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [currentTF]);

  // تحديث البيانات عند تغيير الفريم
  useEffect(() => {
    loadData();
  }, [currentTF]);

  return (
    <div className="flex flex-col h-full">
      {/* شريط الأدوات */}
      <div className="flex items-center justify-between p-2 bg-[#0c111d] border-b border-[#1b2334]">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[#1b2334] rounded-lg p-1">
            {['5m', '15m', '30m', '1h', '4h', '1d'].map((tf) => (
              <button
                key={tf}
                onClick={() => setCurrentTF(tf)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  currentTF === tf
                    ? 'bg-[#4299e1] text-white shadow-lg'
                    : 'text-[#a0aec0] hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-[#a0aec0] text-sm font-bold">
            XAUUSD
          </div>
        </div>
      </div>

      {/* الشارت */}
      <div
        ref={chartContainerRef}
        className="flex-1 bg-[#0a0e17]"
        style={{ width: '100%', height: '100%' }}
      />

      {/* معلومات السعر */}
      <div className="p-3 bg-[#0c111d] border-t border-[#1b2334]">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[#a0aec0]">السعر الحالي:</span>
              <span className="text-2xl font-bold text-[#26a69a]">3,651.75</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#a0aec0]">Bid:</span>
              <span className="font-mono text-[#4299e1]">3,651.49</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#a0aec0]">Ask:</span>
              <span className="font-mono text-[#4299e1]">3,651.75</span>
            </div>
          </div>
          <div className="text-[#a0aec0]">
            <span className="text-[#26a69a]">▲ 0.52%</span>
          </div>
        </div>
      </div>
    </div>
  );
}