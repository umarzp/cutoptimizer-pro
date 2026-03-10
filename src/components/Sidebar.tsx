import React, { useState, useEffect } from "react";
import { PartInput } from "../lib/optimizer";
import { Plus, Trash2, Settings2, LayoutTemplate, Save, Clock, Pencil, Copy, ChevronUp, ChevronDown } from "lucide-react";

interface SidebarProps {
  parts: PartInput[];
  setParts: React.Dispatch<React.SetStateAction<PartInput[]>>;
  onOptimize: () => void;
  allowRotation: boolean;
  setAllowRotation: React.Dispatch<React.SetStateAction<boolean>>;
  targetWastage: string;
  setTargetWastage: React.Dispatch<React.SetStateAction<string>>;
  heuristicPref: string;
  setHeuristicPref: React.Dispatch<React.SetStateAction<string>>;
  sortPref: string;
  setSortPref: React.Dispatch<React.SetStateAction<string>>;
  setIsProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setProgress: React.Dispatch<React.SetStateAction<number>>;
  setProgressText: React.Dispatch<React.SetStateAction<string>>;
}

interface SavedProject {
  id: string;
  date: number;
  parts: PartInput[];
}

interface Template {
  id: string;
  name: string;
  width: string;
  length: string;
}

function getRandomColor() {
  const h = Math.floor(Math.random() * 360);
  const s = 60 + Math.floor(Math.random() * 30);
  const l = 40 + Math.floor(Math.random() * 20);
  
  // Convert HSL to HEX
  const lRatio = l / 100;
  const a = s * Math.min(lRatio, 1 - lRatio) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lRatio - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function getUniqueColor(usedColors: string[]): string {
  const used = new Set(usedColors);
  let c = getRandomColor();
  while (used.has(c)) {
    c = getRandomColor();
  }
  return c;
}

function ensureUniqueColors(parts: PartInput[]): PartInput[] {
  const usedColors = new Set<string>();
  return parts.map(p => {
    let c = p.color;
    while (usedColors.has(c)) {
      c = getRandomColor();
    }
    usedColors.add(c);
    return { ...p, color: c };
  });
}

export default function Sidebar({ 
  parts, 
  setParts, 
  onOptimize, 
  allowRotation, 
  setAllowRotation,
  targetWastage,
  setTargetWastage,
  heuristicPref,
  setHeuristicPref,
  sortPref,
  setSortPref,
  setIsProcessing,
  setProgress,
  setProgressText,
  isFullScreen
}: SidebarProps & { isFullScreen?: boolean }) {
  const [name, setName] = useState("");
  const [width, setWidth] = useState("");
  const [length, setLength] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [color, setColor] = useState(getRandomColor());
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isEditingTemplates, setIsEditingTemplates] = useState(false);
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);

  const [templates, setTemplates] = useState<Template[]>(() => {
    const saved = localStorage.getItem('cutoptimizer-templates');
    if (saved) return JSON.parse(saved);
    return [
      { id: '1', name: 'Base Leg', width: '60', length: '80' },
      { id: '2', name: 'Wall Leg', width: '30', length: '80' },
      { id: '3', name: 'Base Panel', width: '60', length: '' },
      { id: '4', name: 'Wall Panel', width: '35', length: '' },
    ];
  });

  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    const saved = localStorage.getItem('cutoptimizer-projects');
    return saved ? JSON.parse(saved) : [];
  });

  // Ensure unique colors on initial load
  useEffect(() => {
    if (parts.length > 0) {
      const uniqueParts = ensureUniqueColors(parts);
      const hasChanges = uniqueParts.some((p, i) => p.color !== parts[i].color);
      if (hasChanges) {
        setParts(uniqueParts);
      }
    }
  }, []);

  useEffect(() => {
    if (!isFullScreen) {
      setIsMobileExpanded(false);
    }
  }, [isFullScreen]);

  useEffect(() => {
    localStorage.setItem('cutoptimizer-templates', JSON.stringify(templates));
  }, [templates]);

  const saveCurrentProject = async () => {
    if (parts.length === 0) return;
    
    setIsProcessing(true);
    setProgressText("Saving project...");
    setProgress(0);
    
    for (let i = 0; i <= 100; i += 20) {
      setProgress(i);
      await new Promise(r => setTimeout(r, 40));
    }

    const newProj: SavedProject = {
      id: Math.random().toString(36).substring(7),
      date: Date.now(),
      parts: [...parts]
    };
    const updated = [newProj, ...savedProjects].slice(0, 10);
    setSavedProjects(updated);
    localStorage.setItem('cutoptimizer-projects', JSON.stringify(updated));
    
    setTimeout(() => setIsProcessing(false), 200);
  };

  const loadProject = async (proj: SavedProject) => {
    setIsProcessing(true);
    setProgressText("Loading project...");
    setProgress(0);
    
    for (let i = 0; i <= 100; i += 33) {
      setProgress(i);
      await new Promise(r => setTimeout(r, 40));
    }
    
    setParts(ensureUniqueColors(proj.parts));
    setTimeout(() => setIsProcessing(false), 200);
  };

  const deleteProject = (id: string) => {
    const updated = savedProjects.filter(p => p.id !== id);
    setSavedProjects(updated);
    localStorage.setItem('cutoptimizer-projects', JSON.stringify(updated));
  };

  const duplicateProject = (proj: SavedProject) => {
    const newProj = { ...proj, id: Math.random().toString(36).substring(7), date: Date.now() };
    const updated = [newProj, ...savedProjects].slice(0, 10);
    setSavedProjects(updated);
    localStorage.setItem('cutoptimizer-projects', JSON.stringify(updated));
  };

  const handleAdd = () => {
    if (!name || !width || !length || !quantity) return;

    let newParts = [...parts];

    if (editingPartId) {
      newParts = parts.map(p => p.id === editingPartId ? {
        ...p,
        name,
        width: parseFloat(width),
        length: parseFloat(length),
        quantity: parseInt(quantity, 10),
        color
      } : p);
      setParts(newParts);
      setEditingPartId(null);
    } else {
      const newPart: PartInput = {
        id: Math.random().toString(36).substring(7),
        name,
        width: parseFloat(width),
        length: parseFloat(length),
        quantity: parseInt(quantity, 10),
        color,
      };
      newParts = [...parts, newPart];
      setParts(newParts);
    }
    
    setName("");
    setWidth("");
    setLength("");
    setQuantity("1");
    setColor(getUniqueColor(newParts.map(p => p.color)));
  };

  const editPart = (part: PartInput) => {
    setEditingPartId(part.id);
    setName(part.name);
    setWidth(part.width.toString());
    setLength(part.length.toString());
    setQuantity(part.quantity.toString());
    setColor(part.color);
  };

  const removePart = (id: string) => {
    const newParts = parts.filter((p) => p.id !== id);
    setParts(newParts);
    if (editingPartId === id) {
      setEditingPartId(null);
      setName("");
      setWidth("");
      setLength("");
      setQuantity("1");
      setColor(getUniqueColor(newParts.map(p => p.color)));
    }
  };

  const handleTemplateClick = (t: Template) => {
    if (t.width && t.length) {
      const newPart: PartInput = {
        id: Math.random().toString(36).substring(7),
        name: t.name,
        width: parseFloat(t.width),
        length: parseFloat(t.length),
        quantity: 1,
        color: getUniqueColor(parts.map(p => p.color)),
      };
      setParts([...parts, newPart]);
    } else {
      setName(t.name);
      if (t.width) setWidth(t.width);
      if (t.length) setLength(t.length);
    }
  };

  const updateTemplate = (id: string, field: keyof Template, value: string) => {
    setTemplates(templates.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const removeTemplate = (id: string) => {
    setTemplates(templates.filter(t => t.id !== id));
  };

  const addNewTemplate = () => {
    setTemplates([...templates, { id: Math.random().toString(36).substring(7), name: 'New Template', width: '', length: '' }]);
  };

  return (
    <div className={`${isFullScreen ? 'w-full max-w-5xl mx-auto h-full md:h-[90vh] md:my-auto rounded-none md:rounded-2xl shadow-none md:shadow-2xl border-0 md:border border-zinc-200 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden' : `w-full md:w-96 flex-shrink-0 flex flex-col border-b md:border-b-0 md:border-r border-zinc-200 ${isMobileExpanded ? 'h-[70vh] md:h-full' : 'h-auto md:h-full'}`} bg-white z-10 transition-all duration-500`}>
      {isFullScreen ? (
        // Full Screen Layout
        <>
          <div className="w-full md:w-1/2 flex flex-col border-b md:border-b-0 md:border-r border-zinc-200 bg-zinc-50/50">
            <div className="p-6 md:p-8 border-b border-zinc-200 bg-white">
              <div className="flex items-center gap-4 mb-3">
                <div className="bg-indigo-600 p-3 rounded-xl text-white shadow-sm">
                  <LayoutTemplate size={32} />
                </div>
                <h1 className="text-3xl md:text-4xl font-bold text-zinc-900 tracking-tight">
                  CutOptimizer
                </h1>
              </div>
              <p className="text-base md:text-lg text-zinc-500">
                Smart 2D bin packing for sheet materials
              </p>
            </div>
            
            <div className="flex-none md:flex-1 overflow-y-visible md:overflow-y-auto p-6 md:p-8 space-y-8 md:space-y-10">
              {/* Add Custom Part */}
              <section>
                <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4">
                  {editingPartId ? "Edit Part" : "Add Custom Part"}
                </h3>
                <div className="flex flex-col gap-4">
                  <input
                    type="text"
                    placeholder="Part Name (e.g. Shelf)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                  />
                  <div className="flex gap-4">
                    <input
                      type="number"
                      placeholder="Width (cm)"
                      value={width}
                      onChange={(e) => setWidth(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                    />
                    <input
                      type="number"
                      placeholder="Length (cm)"
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                    />
                  </div>
                  <div className="flex gap-4 items-center flex-wrap md:flex-nowrap">
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-12 h-12 p-1 bg-white border border-zinc-300 rounded-lg cursor-pointer shadow-sm flex-shrink-0"
                      title="Part Color"
                    />
                    <input
                      type="number"
                      placeholder="Qty"
                      value={quantity}
                      min="1"
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-24 px-4 py-3 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm flex-shrink-0"
                    />
                    <button
                      onClick={handleAdd}
                      className="flex-1 min-w-[120px] flex items-center justify-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white py-3 rounded-lg text-sm font-medium transition-colors shadow-sm"
                    >
                      {editingPartId ? <><Pencil size={18} /> Update Part</> : <><Plus size={18} /> Add Part</>}
                    </button>
                    {editingPartId && (
                      <button
                        onClick={() => {
                          setEditingPartId(null);
                          setName("");
                          setWidth("");
                          setLength("");
                          setQuantity("1");
                          setColor(getUniqueColor(parts.map(p => p.color)));
                        }}
                        className="px-4 py-3 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded-lg text-sm font-medium transition-colors shadow-sm flex-shrink-0"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Quick Templates */}
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
                    Quick Add (Standard)
                  </h3>
                  <button 
                    onClick={() => setIsEditingTemplates(!isEditingTemplates)}
                    className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    {isEditingTemplates ? 'Done' : 'Edit'}
                  </button>
                </div>
                {isEditingTemplates ? (
                  <div className="space-y-3">
                    {templates.map(t => (
                      <div key={t.id} className="flex gap-2 items-center">
                        <input value={t.name} onChange={e => updateTemplate(t.id, 'name', e.target.value)} className="flex-1 px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" placeholder="Name" />
                        <input value={t.width} onChange={e => updateTemplate(t.id, 'width', e.target.value)} className="w-20 px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" placeholder="W" />
                        <input value={t.length} onChange={e => updateTemplate(t.id, 'length', e.target.value)} className="w-20 px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" placeholder="L" />
                        <button onClick={() => removeTemplate(t.id)} className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={16}/></button>
                      </div>
                    ))}
                    <button onClick={addNewTemplate} className="w-full py-2 border-2 border-dashed border-zinc-300 rounded-lg text-sm text-zinc-500 hover:border-indigo-300 hover:text-indigo-600 transition-colors font-medium">
                      + Add Template
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {templates.map(t => (
                      <button
                        key={t.id}
                        onClick={() => handleTemplateClick(t)}
                        className="text-left px-4 py-3 bg-white border border-zinc-200 hover:border-indigo-300 hover:bg-indigo-50 rounded-lg text-sm transition-colors shadow-sm"
                      >
                        <span className="block font-medium text-zinc-800">{t.name || 'Unnamed'}</span>
                        <span className="text-xs text-zinc-500">{t.width || 'L'} × {t.length || 'L'} cm</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          <div className="w-full md:w-1/2 flex flex-col bg-white">
            <div className="flex-none md:flex-1 overflow-y-visible md:overflow-y-auto p-6 md:p-8 space-y-8 md:space-y-10">
              {/* Parts List */}
              <section>
                <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4">
                  Parts List ({parts.length})
                </h3>
                {parts.length === 0 ? (
                  <div className="bg-zinc-50 border border-zinc-200 border-dashed rounded-xl p-8 text-center">
                    <p className="text-zinc-500">No parts added yet. Add parts to begin optimization.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {parts.map((part) => (
                      <div
                        key={part.id}
                        className={`flex items-center justify-between p-4 border rounded-xl transition-colors shadow-sm ${editingPartId === part.id ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-zinc-200'}`}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className="w-4 h-4 rounded-full shadow-sm"
                            style={{ backgroundColor: part.color }}
                          />
                          <div>
                            <p className="text-base font-medium text-zinc-800">
                              {part.name}
                            </p>
                            <p className="text-sm text-zinc-500">
                              {part.width} × {part.length} cm • Qty: {part.quantity}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => editPart(part)}
                            className="p-2 text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Pencil size={18} />
                          </button>
                          <button
                            onClick={() => removePart(part.id)}
                            className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Remove"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent Works */}
              {savedProjects.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Clock size={16} /> Recent Works
                  </h3>
                  <div className="space-y-3">
                    {savedProjects.map(proj => (
                      <div key={proj.id} className="flex items-center justify-between p-3 bg-zinc-50 border border-zinc-200 rounded-xl group hover:bg-white transition-colors shadow-sm">
                        <div className="text-sm font-medium text-zinc-700">
                          {new Date(proj.date).toLocaleDateString()} <span className="text-zinc-400 font-normal ml-2">{proj.parts.length} parts</span>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => loadProject(proj)} className="text-sm font-medium bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-200 transition-colors" title="Load">
                            Load
                          </button>
                          <button onClick={() => duplicateProject(proj)} className="p-1.5 text-zinc-400 hover:text-indigo-600 transition-colors" title="Duplicate">
                            <Copy size={16} />
                          </button>
                          <button onClick={() => deleteProject(proj.id)} className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors" title="Delete">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="p-6 md:p-8 border-t border-zinc-200 bg-zinc-50">
              <div className="flex items-center justify-between mb-4 md:mb-6">
                <span className="text-base font-medium text-zinc-700">Allow Rotation</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={allowRotation}
                    onChange={(e) => setAllowRotation(e.target.checked)}
                  />
                  <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
              <div className="flex items-center justify-between mb-4 md:mb-6">
                <span className="text-base font-medium text-zinc-700">Target Wastage (%)</span>
                <input 
                  type="number" 
                  placeholder="e.g. 10" 
                  value={targetWastage}
                  onChange={(e) => setTargetWastage(e.target.value)}
                  className="w-24 px-3 py-2 bg-white border border-zinc-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right shadow-sm"
                />
              </div>
              
              <div className="flex gap-4 mb-4">
                <button
                  onClick={saveCurrentProject}
                  disabled={parts.length === 0}
                  className="flex-1 flex items-center justify-center gap-2 bg-white border border-zinc-300 hover:bg-zinc-50 disabled:bg-zinc-100 disabled:text-zinc-400 disabled:cursor-not-allowed text-zinc-700 py-3 rounded-xl font-medium transition-colors shadow-sm text-base"
                >
                  <Save size={20} />
                  Save Parts
                </button>
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`flex items-center justify-center px-4 rounded-xl border transition-colors shadow-sm ${showSettings ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white border-zinc-300 hover:bg-zinc-50 text-zinc-700'}`}
                  title="Optimization Settings"
                >
                  <Settings2 size={20} />
                </button>
              </div>

              {showSettings && (
                <div className="mb-6 p-4 bg-white border border-zinc-200 rounded-xl space-y-4 shadow-sm">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Heuristic Method</label>
                    <select 
                      value={heuristicPref}
                      onChange={(e) => setHeuristicPref(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ALL">Auto (Best of All)</option>
                      <option value="BSSF">Best Short Side Fit</option>
                      <option value="BLSF">Best Long Side Fit</option>
                      <option value="BAF">Best Area Fit</option>
                      <option value="TOP_LEFT">Top-Left (Dense)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Sort Method</label>
                    <select 
                      value={sortPref}
                      onChange={(e) => setSortPref(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ALL">Auto (Best of All)</option>
                      <option value="AREA">By Area (Desc)</option>
                      <option value="PERIMETER">By Perimeter (Desc)</option>
                      <option value="MAX_SIDE">By Max Side (Desc)</option>
                      <option value="WIDTH">By Width (Desc)</option>
                    </select>
                  </div>
                  <p className="text-xs text-zinc-500 leading-tight">
                    "Auto" tries all combinations to find the best layout. Specific methods speed up optimization but may increase wastage.
                  </p>
                </div>
              )}

              <button
                onClick={onOptimize}
                disabled={parts.length === 0}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white py-4 rounded-xl font-semibold text-lg transition-colors shadow-md"
              >
                <LayoutTemplate size={24} />
                Rearrange & Optimize
              </button>
              <p className="text-sm text-center text-zinc-500 mt-4">
                Standard Sheet: 122cm × 244cm
              </p>
            </div>
          </div>
        </>
      ) : (
        // Sidebar Layout
        <>
          <div 
            className="p-4 md:p-6 border-b border-zinc-100 flex justify-between items-center cursor-pointer md:cursor-default"
            onClick={() => setIsMobileExpanded(!isMobileExpanded)}
          >
            <div>
              <div className="flex items-center gap-3 mb-1 md:mb-2">
                <div className="bg-indigo-600 p-2 rounded-lg text-white">
                  <LayoutTemplate size={24} />
                </div>
                <h1 className="text-xl md:text-2xl font-bold text-zinc-900 tracking-tight">
                  CutOptimizer
                </h1>
              </div>
              <p className="text-sm text-zinc-500 hidden md:block">
                Reduce sheet wastage with smart packing.
              </p>
              <p className="text-xs text-zinc-500 md:hidden">
                {parts.length} parts • {targetWastage ? `Target: ${targetWastage}%` : 'Auto'}
              </p>
            </div>
            <button className="md:hidden p-2 text-zinc-500 hover:bg-zinc-100 rounded-lg">
              {isMobileExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>

          <div className={`flex-1 overflow-y-auto p-4 md:p-6 space-y-6 md:space-y-8 ${isMobileExpanded ? 'block' : 'hidden md:block'}`}>
            {/* Recent Works */}
            {savedProjects.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Clock size={14} /> Recent Works
                </h3>
                <div className="space-y-2">
                  {savedProjects.map(proj => (
                    <div key={proj.id} className="flex items-center justify-between p-2 bg-zinc-50 border border-zinc-200 rounded-md group">
                      <div className="text-sm text-zinc-700">
                        {new Date(proj.date).toLocaleDateString()} - {proj.parts.length} parts
                      </div>
                      <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <button onClick={() => loadProject(proj)} className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-200 transition-colors" title="Load">
                          Load
                        </button>
                        <button onClick={() => duplicateProject(proj)} className="p-1 text-zinc-400 hover:text-indigo-600 transition-colors" title="Duplicate">
                          <Copy size={14} />
                        </button>
                        <button onClick={() => deleteProject(proj.id)} className="p-1 text-zinc-400 hover:text-red-500 transition-colors" title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quick Add Templates */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                  Quick Add (Standard)
                </h3>
                <button 
                  onClick={() => setIsEditingTemplates(!isEditingTemplates)}
                  className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  {isEditingTemplates ? 'Done' : 'Edit'}
                </button>
              </div>
              {isEditingTemplates ? (
                <div className="space-y-2">
                  {templates.map(t => (
                    <div key={t.id} className="flex gap-1 items-center">
                      <input value={t.name} onChange={e => updateTemplate(t.id, 'name', e.target.value)} className="flex-1 px-2 py-1.5 bg-white border border-zinc-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Name" />
                      <input value={t.width} onChange={e => updateTemplate(t.id, 'width', e.target.value)} className="w-12 px-2 py-1.5 bg-white border border-zinc-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="W" />
                      <input value={t.length} onChange={e => updateTemplate(t.id, 'length', e.target.value)} className="w-12 px-2 py-1.5 bg-white border border-zinc-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="L" />
                      <button onClick={() => removeTemplate(t.id)} className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"><Trash2 size={14}/></button>
                    </div>
                  ))}
                  <button onClick={addNewTemplate} className="w-full py-1.5 border-2 border-dashed border-zinc-300 rounded-md text-xs text-zinc-500 hover:border-indigo-300 hover:text-indigo-600 transition-colors font-medium">
                    + Add Template
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {templates.map(t => (
                    <button
                      key={t.id}
                      onClick={() => handleTemplateClick(t)}
                      className="text-xs py-2 px-3 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-md text-zinc-700 transition-colors text-left"
                    >
                      <span className="block font-medium">{t.name || 'Unnamed'}</span>
                      <span className="text-zinc-400">{t.width || 'L'} × {t.length || 'L'} cm</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Add Custom Part */}
            <section>
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
                Add Custom Part
              </h3>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Part Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex gap-3">
                  <input
                    type="number"
                    placeholder="Width (cm)"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <input
                    type="number"
                    placeholder="Length (cm)"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex gap-3 items-center flex-wrap md:flex-nowrap">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-10 h-10 p-1 bg-white border border-zinc-300 rounded-md cursor-pointer flex-shrink-0"
                    title="Part Color"
                  />
                  <input
                    type="number"
                    placeholder="Qty"
                    value={quantity}
                    min="1"
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-20 px-3 py-2 bg-white border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-shrink-0"
                  />
                  <button
                    onClick={handleAdd}
                    className="flex-1 min-w-[120px] flex items-center justify-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white py-2 rounded-md text-sm font-medium transition-colors"
                  >
                    {editingPartId ? <><Pencil size={16} /> Update Part</> : <><Plus size={16} /> Add Part</>}
                  </button>
                  {editingPartId && (
                    <button
                      onClick={() => {
                        setEditingPartId(null);
                        setName("");
                        setWidth("");
                        setLength("");
                        setQuantity("1");
                        setColor(getUniqueColor(parts.map(p => p.color)));
                      }}
                      className="px-3 py-2 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded-md text-sm font-medium transition-colors flex-shrink-0"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Parts List */}
            <section>
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
                Parts List ({parts.length})
              </h3>
              {parts.length === 0 ? (
                <p className="text-sm text-zinc-500 italic">No parts added yet.</p>
              ) : (
                <div className="space-y-2">
                  {parts.map((part) => (
                    <div
                      key={part.id}
                      className={`flex items-center justify-between p-3 border rounded-md transition-colors ${editingPartId === part.id ? 'bg-indigo-50 border-indigo-200' : 'bg-zinc-50 border-zinc-200'}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: part.color }}
                        />
                        <div>
                          <p className="text-sm font-medium text-zinc-800">
                            {part.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {part.width} × {part.length} cm • Qty: {part.quantity}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => editPart(part)}
                          className="text-zinc-400 hover:text-indigo-600 transition-colors"
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => removePart(part.id)}
                          className="text-zinc-400 hover:text-red-500 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className={`p-4 md:p-6 border-t border-zinc-100 bg-zinc-50 ${isMobileExpanded ? 'block' : 'hidden md:block'}`}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-zinc-700">Allow Rotation</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={allowRotation}
                  onChange={(e) => setAllowRotation(e.target.checked)}
                />
                <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-zinc-700">Target Wastage (%)</span>
              <input 
                type="number" 
                placeholder="e.g. 10" 
                value={targetWastage}
                onChange={(e) => setTargetWastage(e.target.value)}
                className="w-20 px-2 py-1 bg-white border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right"
              />
            </div>
            <div className="flex gap-2 mb-3">
              <button
                onClick={saveCurrentProject}
                disabled={parts.length === 0}
                className="flex-1 flex items-center justify-center gap-2 bg-white border border-zinc-300 hover:bg-zinc-50 disabled:bg-zinc-100 disabled:text-zinc-400 disabled:cursor-not-allowed text-zinc-700 py-2 rounded-lg font-medium transition-colors shadow-sm text-sm"
              >
                <Save size={16} />
                Save Parts
              </button>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={`flex items-center justify-center p-2 rounded-lg border transition-colors shadow-sm ${showSettings ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white border-zinc-300 hover:bg-zinc-50 text-zinc-700'}`}
                title="Optimization Settings"
              >
                <Settings2 size={16} />
              </button>
            </div>

            {showSettings && (
              <div className="mb-4 p-3 bg-white border border-zinc-200 rounded-lg space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Heuristic Method</label>
                  <select 
                    value={heuristicPref}
                    onChange={(e) => setHeuristicPref(e.target.value)}
                    className="w-full px-2 py-1.5 bg-zinc-50 border border-zinc-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">Auto (Best of All)</option>
                    <option value="BSSF">Best Short Side Fit</option>
                    <option value="BLSF">Best Long Side Fit</option>
                    <option value="BAF">Best Area Fit</option>
                    <option value="TOP_LEFT">Top-Left (Dense)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Sort Method</label>
                  <select 
                    value={sortPref}
                    onChange={(e) => setSortPref(e.target.value)}
                    className="w-full px-2 py-1.5 bg-zinc-50 border border-zinc-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">Auto (Best of All)</option>
                    <option value="AREA">By Area (Desc)</option>
                    <option value="PERIMETER">By Perimeter (Desc)</option>
                    <option value="MAX_SIDE">By Max Side (Desc)</option>
                    <option value="WIDTH">By Width (Desc)</option>
                  </select>
                </div>
                <p className="text-[10px] text-zinc-500 leading-tight">
                  "Auto" tries all combinations to find the best layout. Specific methods speed up optimization but may increase wastage.
                </p>
              </div>
            )}

            <button
              onClick={onOptimize}
              disabled={parts.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white py-3 rounded-lg font-medium transition-colors shadow-sm"
            >
              <LayoutTemplate size={20} />
              Rearrange & Optimize
            </button>
            <p className="text-xs text-center text-zinc-500 mt-3">
              Standard Sheet: 122cm × 244cm
            </p>
          </div>
        </>
      )}
    </div>
  );
}
