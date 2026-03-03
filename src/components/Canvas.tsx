import React, { useState, useRef } from "react";
import { PlacedPart, Sheet, placePieceClosestTo, rebuildSheet, getNonOverlappingFreeRects } from "../lib/optimizer";
import { RotateCw } from "lucide-react";

interface CanvasProps {
  sheets: Sheet[];
  setSheets: React.Dispatch<React.SetStateAction<Sheet[]>>;
  sheetW: number;
  sheetH: number;
}

export default function Canvas({ sheets, setSheets, sheetW, sheetH }: CanvasProps) {
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  if (sheets.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 border-l border-zinc-200">
        <div className="text-center text-zinc-400">
          <p className="text-lg font-medium">No parts to optimize</p>
          <p className="text-sm">Add parts and click "Rearrange & Optimize"</p>
        </div>
      </div>
    );
  }

  const totalArea = sheets.length * sheetW * sheetH;
  const usedArea = sheets.reduce((sum, s) => sum + s.usedArea, 0);
  const wastePercentage = (((totalArea - usedArea) / totalArea) * 100).toFixed(
    1,
  );

  let selectedPart: PlacedPart | null = null;
  if (selectedPartId) {
    for (const s of sheets) {
      const p = s.placedParts.find(p => p.id === selectedPartId);
      if (p) {
        selectedPart = p;
        break;
      }
    }
  }

  const handleContainerDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Allow dropping
    
    const container = containerRef.current;
    if (!container) return;

    const scrollSpeed = 15;
    const edgeThreshold = 80; // pixels from edge to trigger scroll

    const rect = container.getBoundingClientRect();
    const y = e.clientY - rect.top;

    if (y < edgeThreshold) {
      container.scrollTop -= scrollSpeed;
    } else if (rect.height - y < edgeThreshold) {
      container.scrollTop += scrollSpeed;
    }
  };

  const handleDragStart = (e: React.DragEvent, sheetId: string, part: PlacedPart) => {
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    e.dataTransfer.setData('application/json', JSON.stringify({ sheetId, partId: part.id, offsetX, offsetY }));
    e.dataTransfer.effectAllowed = 'move';
    setSelectedPartId(part.id);
  };

  const handleDrop = (e: React.DragEvent, targetSheetId: string) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/json');
    if (!data) return;
    
    try {
      const { sheetId, partId, offsetX, offsetY } = JSON.parse(data);
      
      const sheetRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const dropX = e.clientX - sheetRect.left;
      const dropY = e.clientY - sheetRect.top;
      
      const scaleX = sheetW / sheetRect.width;
      const scaleY = sheetH / sheetRect.height;
      
      const newX = (dropX - offsetX) * scaleX;
      const newY = (dropY - offsetY) * scaleY;

      // Use requestAnimationFrame to avoid blocking the dragend event
      requestAnimationFrame(() => {
        setSheets(prev => {
          let newSheets = [...prev];
          const sourceSheetIdx = newSheets.findIndex(s => s.id === sheetId);
          const targetSheetIdx = newSheets.findIndex(s => s.id === targetSheetId);
          if (sourceSheetIdx === -1 || targetSheetIdx === -1) return prev;

          const sourceSheet = { ...newSheets[sourceSheetIdx], placedParts: [...newSheets[sourceSheetIdx].placedParts] };
          const partIdx = sourceSheet.placedParts.findIndex(p => p.id === partId);
          if (partIdx === -1) return prev;

          const part = { ...sourceSheet.placedParts[partIdx] };
          sourceSheet.placedParts.splice(partIdx, 1);
          
          const targetSheet = sourceSheetIdx === targetSheetIdx ? sourceSheet : { ...newSheets[targetSheetIdx], placedParts: [...newSheets[targetSheetIdx].placedParts] };
          
          // Try to place the piece closest to the drop position
          const placedPiece = placePieceClosestTo(sheetW, sheetH, targetSheet.placedParts, part, newX, newY);
          
          if (placedPiece) {
            targetSheet.placedParts.push(placedPiece);
          } else {
            // If it doesn't fit, revert to original position
            sourceSheet.placedParts.push(part);
            return prev;
          }

          // Rebuild free rects and used area
          const sourceRebuild = rebuildSheet(sheetW, sheetH, sourceSheet.placedParts);
          sourceSheet.freeRects = sourceRebuild.freeRects;
          sourceSheet.usedArea = sourceRebuild.usedArea;

          if (sourceSheetIdx !== targetSheetIdx) {
            const targetRebuild = rebuildSheet(sheetW, sheetH, targetSheet.placedParts);
            targetSheet.freeRects = targetRebuild.freeRects;
            targetSheet.usedArea = targetRebuild.usedArea;
          }

          newSheets[sourceSheetIdx] = sourceSheet;
          newSheets[targetSheetIdx] = targetSheet;

          // Remove empty sheets
          newSheets = newSheets.filter(s => s.placedParts.length > 0);

          return newSheets;
        });
      });
    } catch (err) {
      console.error("Failed to parse drag data", err);
    }
  };

  const handleRotate = (e: React.MouseEvent, sheetId: string, partId: string) => {
    e.stopPropagation();
    setSheets(prev => {
      let newSheets = [...prev];
      const sheetIdx = newSheets.findIndex(s => s.id === sheetId);
      if (sheetIdx === -1) return prev;
      
      const sheet = { ...newSheets[sheetIdx], placedParts: [...newSheets[sheetIdx].placedParts] };
      const partIdx = sheet.placedParts.findIndex(p => p.id === partId);
      if (partIdx === -1) return prev;

      const part = { ...sheet.placedParts[partIdx] };
      sheet.placedParts.splice(partIdx, 1);
      
      const temp = part.w;
      part.w = part.h;
      part.h = temp;
      part.rotated = !part.rotated;
      
      // Try to place the rotated piece closest to its original position
      const placedPiece = placePieceClosestTo(sheetW, sheetH, sheet.placedParts, part, part.x, part.y);
      
      if (placedPiece) {
        sheet.placedParts.push(placedPiece);
      } else {
        // If it doesn't fit rotated, revert
        part.w = part.h;
        part.h = temp;
        part.rotated = !part.rotated;
        sheet.placedParts.push(part);
        return prev;
      }

      const rebuild = rebuildSheet(sheetW, sheetH, sheet.placedParts);
      sheet.freeRects = rebuild.freeRects;
      sheet.usedArea = rebuild.usedArea;

      newSheets[sheetIdx] = sheet;
      
      // Remove empty sheets
      newSheets = newSheets.filter(s => s.placedParts.length > 0);
      
      return newSheets;
    });
  };

  return (
    <div 
      ref={containerRef}
      className="flex-1 overflow-y-auto bg-zinc-100 p-4 md:p-8 border-t md:border-t-0 md:border-l border-zinc-200 relative" 
      onClick={() => setSelectedPartId(null)}
      onDragOver={handleContainerDragOver}
    >
      <div className="max-w-5xl mx-auto pb-32">
        <div className="mb-6 md:mb-8 bg-white p-4 md:p-6 rounded-xl shadow-sm border border-zinc-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-0">
          <div>
            <h2 className="text-xl md:text-2xl font-semibold text-zinc-800">
              Optimization Results
            </h2>
            <p className="text-sm md:text-base text-zinc-500 mt-1">Total Sheets: {sheets.length} <span className="text-xs ml-0 md:ml-2 block md:inline mt-1 md:mt-0">(Drag to move, click to select and rotate)</span></p>
          </div>
          <div className="text-left md:text-right">
            <div className="text-2xl md:text-3xl font-bold text-emerald-600">
              {wastePercentage}%
            </div>
            <div className="text-xs md:text-sm text-zinc-500 uppercase tracking-wider font-medium">
              Total Wastage
            </div>
          </div>
        </div>

        <div className="space-y-8 md:space-y-12">
          {sheets.map((sheet, idx) => {
                    const sheetWaste = (
                      ((sheetW * sheetH - sheet.usedArea) / (sheetW * sheetH)) *
                      100
                    ).toFixed(1);
                    
                    const nonOverlappingFreeRects = getNonOverlappingFreeRects(sheetW, sheetH, sheet.placedParts);

                    return (
                      <div
                        key={sheet.id}
                        className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-zinc-200"
                      >
                        <div className="flex justify-between items-center mb-4">
                          <h3 className="text-lg font-medium text-zinc-800">
                            Sheet {idx + 1}
                          </h3>
                          <span className="text-sm text-zinc-500">
                            Wastage: {sheetWaste}%
                          </span>
                        </div>

                        <div
                          className="relative border-2 border-zinc-300 bg-zinc-50 mx-auto"
                          style={{
                            width: "100%",
                            maxWidth: "400px",
                            aspectRatio: `${sheetW} / ${sheetH}`,
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleDrop(e, sheet.id)}
                        >
                          {/* Render Free Rects */}
                          {nonOverlappingFreeRects.map((fr, i) => {
                            let canFit = false;
                            if (selectedPart) {
                              const origW = selectedPart.rotated ? selectedPart.h : selectedPart.w;
                              const origH = selectedPart.rotated ? selectedPart.w : selectedPart.h;
                              canFit = (origW <= fr.w && origH <= fr.h) || (origH <= fr.w && origW <= fr.h);
                            }

                            const isHighlighted = selectedPart ? canFit : false;
                            
                            // Only render free rects if a part is selected and it can fit
                            if (!selectedPart || !canFit) return null;

                            return (
                              <div
                                key={`fr-${i}`}
                                className={`absolute flex items-center justify-center pointer-events-none transition-colors border-2 border-emerald-500 bg-emerald-500/20 z-10`}
                                style={{
                                  left: `${(fr.x / sheetW) * 100}%`,
                                  top: `${(fr.y / sheetH) * 100}%`,
                                  width: `${(fr.w / sheetW) * 100}%`,
                                  height: `${(fr.h / sheetH) * 100}%`,
                                }}
                              >
                                {fr.w >= 15 && fr.h >= 15 && (
                                  <span className={`text-[9px] font-mono text-center font-medium text-emerald-800`}>
                                    {Math.round(fr.w)}x{Math.round(fr.h)}
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          {/* Render Placed Parts */}
                          {sheet.placedParts.map((part) => {
                            const isSelected = selectedPartId === part.id;
                            return (
                              <div
                                key={part.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, sheet.id, part)}
                                onClick={(e) => { e.stopPropagation(); setSelectedPartId(part.id); }}
                                className={`absolute border flex items-center justify-center group cursor-move transition-shadow ${isSelected ? 'ring-2 ring-indigo-500 z-20 border-indigo-500' : 'border-black/20 shadow-sm hover:z-10 hover:ring-2 hover:ring-indigo-300'}`}
                                style={{
                                  left: `${(part.x / sheetW) * 100}%`,
                                  top: `${(part.y / sheetH) * 100}%`,
                                  width: `${(part.w / sheetW) * 100}%`,
                                  height: `${(part.h / sheetH) * 100}%`,
                                  backgroundColor: part.color,
                                }}
                                title={`${part.name} (${part.rotated ? part.h : part.w}x${part.rotated ? part.w : part.h})`}
                              >
                                <span className={`text-[10px] font-mono text-white font-bold drop-shadow-md px-1 text-center leading-tight transition-opacity pointer-events-none ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                  {part.name}
                                  <br />
                                  {part.rotated ? part.h : part.w}x
                                  {part.rotated ? part.w : part.h}
                                </span>
                                
                                {isSelected && (
                                  <>
                                    <button 
                                      onClick={(e) => handleRotate(e, sheet.id, part.id)}
                                      className="absolute -top-4 -right-4 bg-white border border-zinc-200 rounded-full p-2 shadow-md hover:bg-zinc-50 text-zinc-700 z-30"
                                      title="Rotate"
                                    >
                                      <RotateCw size={16} />
                                    </button>
                                    <button 
                                      onClick={(e) => handleRotate(e, sheet.id, part.id)}
                                      className="absolute -bottom-4 -left-4 bg-white border border-zinc-200 rounded-full p-2 shadow-md hover:bg-zinc-50 text-zinc-700 z-30"
                                      title="Rotate"
                                    >
                                      <RotateCw size={16} />
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-4 text-xs text-zinc-500 text-center">
                          Standard Sheet: {sheetW}cm x {sheetH}cm
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
    </div>
  );
}
