import { useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { X } from 'lucide-react';

export default function BarcodeScanner({ 
  onResult, 
  onClose 
}: { 
  onResult: (text: string) => void;
  onClose: () => void;
}) {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      {
        qrbox: { width: 250, height: 150 },
        fps: 10,
        rememberLastUsedCamera: true,
        supportedScanTypes: [] // Use defaults
      },
      false
    );
    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        if (scannerRef.current) {
          scannerRef.current.clear().catch(console.error);
        }
        onResult(decodedText);
      },
      () => {
        // Unused error callback for continuous scanning
      }
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
        scannerRef.current = null;
      }
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden transform scale-100 transition-transform">
        <div className="p-4 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center bg-gray-50 dark:bg-zinc-800">
          <h3 className="font-bold text-lg text-gray-800 dark:text-gray-100">Scanner un Code-Barres</h3>
          <button 
            onClick={onClose} 
            className="p-2 text-gray-500 hover:text-gray-700 bg-white dark:bg-zinc-700 dark:hover:bg-zinc-600 rounded-full transition-colors shadow-sm"
          >
            <X className="w-5 h-5"/>
          </button>
        </div>
        <div className="p-6 bg-white dark:bg-zinc-900">
          <div id="reader" className="w-full rounded-2xl overflow-hidden shadow-inner border border-gray-100 dark:border-zinc-800"></div>
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
            Placez le code-barres ou le QR code dans le cadre pour le scanner.
          </p>
        </div>
      </div>
    </div>
  );
}
