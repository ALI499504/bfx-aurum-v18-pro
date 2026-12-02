'use client';

// شارت XAUUSD — باستخدام مكتبة Lightweight Charts من TradingView
// شارت احترافي مع شموع واضحة جداً وواجهة جميلة
import { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickData, LineData, IChartApi, ISeriesApi, CrosshairMode, Time } from 'lightweight-charts';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface ChartCandle { t: number; o: number; h: number; l: number; c: number; v?: number }

// تسمية الفريمات
const TF_MAP: Record<string, string> = {
  '5m': 'M5', '15m': 'M15', '30m': 'H30', '1h': 'H1', '4h': 'H4', '1d': 'D1',
};

interface ChartProps {
  tfLabel?: string;
  candles?: ChartCandle[];
  emaFast?: ChartCandle[];
  emaSlow?: ChartCandle[];
  trades?: Array<{
    entryT: number;
    dir: string;
    strategy: string;
    pnl: number;
  }>;
  showEma?: boolean;
  levels?: Array<{
    price: number;
    title: string;
    color: string;
    t?: number;
  }>;
  liveCandle?: ChartCandle;
  scheme?: any;
}

export default function GoldChartNew(props: ChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const bidLineRef = useRef<ISeriesApi<'Line'> | null>(null);

  const [currentTF, setCurrentTF] = useState<string>('5m');
  const [symbol, setSymbol] = useState<string>('XAUUSD');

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
    if (!chartRef.current || !candlestickSeriesRef.current || !bidLineRef.current) return;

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
    });

    bidLineRef.current = bidLine;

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
            {Object.entries(TF_MAP).map(([tf, label]) => (
              <button
                key={tf}
                onClick={() => setCurrentTF(tf)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  currentTF === tf
                    ? 'bg-[#4299e1] text-white shadow-lg'
                    : 'text-[#a0aec0] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button className="p-2 bg-[#1b2334] rounded-lg text-[#a0aec0] hover:text-white hover:bg-[#2d3748] transition-colors">
            <ZoomIn className="w-5 h-5" />
          </button>
          <button className="p-2 bg-[#1b2334] rounded-lg text-[#a0aec0] hover:text-white hover:bg-[#2d3748] transition-colors">
            <ZoomOut className="w-5 h-5" />
          </button>
          <button className="p-2 bg-[#1b2334] rounded-lg text-[#a0aec0] hover:text-white hover:bg-[#2d3748] transition-colors">
            <Maximize2 className="w-5 h-5" />
          </button>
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