import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Canvas from "./components/Canvas";
import { PartInput, Sheet, optimize } from "./lib/optimizer";
import { AlertTriangle } from "lucide-react";

const SHEET_WIDTH = 122;
const SHEET_HEIGHT = 244;

export default function App() {
  const [parts, setParts] = useState<PartInput[]>(() => {
    const saved = localStorage.getItem('cutoptimizer-current');
    return saved ? JSON.parse(saved) : [];
  });
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [allowRotation, setAllowRotation] = useState(true);
  const [targetWastage, setTargetWastage] = useState<string>("");
  
  const [heuristicPref, setHeuristicPref] = useState<string>(() => localStorage.getItem('cutoptimizer-heuristic') || 'ALL');
  const [sortPref, setSortPref] = useState<string>(() => localStorage.getItem('cutoptimizer-sort') || 'ALL');
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [pendingSheets, setPendingSheets] = useState<Sheet[] | null>(null);
  const [achievedWastage, setAchievedWastage] = useState(0);
  
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('cutoptimizer-current', JSON.stringify(parts));
  }, [parts]);

  useEffect(() => {
    localStorage.setItem('cutoptimizer-heuristic', heuristicPref);
    localStorage.setItem('cutoptimizer-sort', sortPref);
  }, [heuristicPref, sortPref]);

  const handleOptimize = async () => {
    const totalQuantity = parts.reduce((sum, p) => sum + p.quantity, 0);
    if (totalQuantity > 300) {
      setErrorMsg(`You have added ${totalQuantity} parts, which exceeds the system's safe capacity of 300 parts and may cause the browser to hang. Please reduce the number of parts and try again.`);
      return;
    }

    setIsProcessing(true);
    setProgressText("Optimizing layout...");
    setProgress(0);
    
    try {
      const result = await optimize(parts, SHEET_WIDTH, SHEET_HEIGHT, allowRotation, setProgress, heuristicPref, sortPref);
      
      const totalArea = result.length * SHEET_WIDTH * SHEET_HEIGHT;
      const usedArea = result.reduce((sum, s) => sum + s.usedArea, 0);
      const wastePercentage = totalArea === 0 ? 0 : ((totalArea - usedArea) / totalArea) * 100;

      setTimeout(() => {
        setIsProcessing(false);
        
        if (targetWastage && !isNaN(parseFloat(targetWastage))) {
          const target = parseFloat(targetWastage);
          if (wastePercentage > target) {
            setPendingSheets(result);
            setAchievedWastage(wastePercentage);
            setShowModal(true);
            return;
          }
        }
        
        setSheets(result);
      }, 200);
    } catch (err) {
      console.error(err);
      setErrorMsg("An unexpected error occurred during optimization. Please try again or reduce the number of parts.");
      setIsProcessing(false);
    }
  };

  const acceptPending = () => {
    if (pendingSheets) setSheets(pendingSheets);
    setShowModal(false);
    setPendingSheets(null);
  };

  const cancelPending = () => {
    setShowModal(false);
    setPendingSheets(null);
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-full bg-zinc-100 font-sans overflow-hidden relative">
      {isProcessing && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-900/20 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-xl w-80 mx-4">
            <h3 className="text-lg font-medium text-zinc-800 mb-4">{progressText}</h3>
            <div className="w-full bg-zinc-200 rounded-full h-2.5 mb-2 overflow-hidden">
              <div 
                className="bg-indigo-600 h-2.5 rounded-full transition-all duration-75 ease-out" 
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              ></div>
            </div>
            <p className="text-right text-sm text-zinc-500">{Math.round(progress)}%</p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-900/40 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-xl max-w-md w-full mx-4">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-semibold text-zinc-900">Processing Error</h3>
            </div>
            <p className="text-zinc-600 mb-6">{errorMsg}</p>
            <div className="flex justify-end">
              <button 
                onClick={() => setErrorMsg(null)}
                className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-900/40 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-xl max-w-md w-full mx-4">
            <div className="flex items-center gap-3 text-amber-600 mb-4">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-semibold text-zinc-900">Target Not Possible</h3>
            </div>
            <p className="text-zinc-600 mb-6">
              It is mathematically not possible to achieve your target wastage of <span className="font-bold">{targetWastage}%</span> with the current parts and sheet size. 
              <br/><br/>
              The most accurate and smallest possible wastage found is <span className="font-bold text-indigo-600">{achievedWastage.toFixed(1)}%</span>.
            </p>
            <div className="flex gap-3 justify-end">
              <button 
                onClick={cancelPending}
                className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={acceptPending}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors"
              >
                Accept {achievedWastage.toFixed(1)}%
              </button>
            </div>
          </div>
        </div>
      )}
      
      <Sidebar 
        parts={parts} 
        setParts={setParts} 
        onOptimize={handleOptimize} 
        allowRotation={allowRotation}
        setAllowRotation={setAllowRotation}
        targetWastage={targetWastage}
        setTargetWastage={setTargetWastage}
        heuristicPref={heuristicPref}
        setHeuristicPref={setHeuristicPref}
        sortPref={sortPref}
        setSortPref={setSortPref}
        setIsProcessing={setIsProcessing}
        setProgress={setProgress}
        setProgressText={setProgressText}
        isFullScreen={sheets.length === 0}
      />
      <Canvas sheets={sheets} setSheets={setSheets} sheetW={SHEET_WIDTH} sheetH={SHEET_HEIGHT} />
    </div>
  );
}
