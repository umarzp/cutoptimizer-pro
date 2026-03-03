import { Link } from "react-router-dom";
import { LayoutDashboard, Scissors } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-3xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-zinc-900 mb-4 tracking-tight">
            Workshop Tools
          </h1>
          <p className="text-lg text-zinc-600 max-w-xl mx-auto">
            Select a tool below to get started with your project planning and optimization.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Kitchen Modules Card */}
          <Link 
            to="/kitchen-modules"
            className="group relative bg-white p-8 rounded-2xl shadow-sm border border-zinc-200 hover:shadow-md hover:border-indigo-300 transition-all duration-200 flex flex-col items-center text-center overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-teal-500 transform origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-200">
              <LayoutDashboard size={32} strokeWidth={1.5} />
            </div>
            <h2 className="text-2xl font-semibold text-zinc-900 mb-3">Kitchen Modules</h2>
            <p className="text-zinc-500 leading-relaxed">
              Design and plan kitchen cabinetry modules. Configure dimensions, materials, and generate parts lists.
            </p>
          </Link>

          {/* Cut Optimizer Card */}
          <Link 
            to="/cut-optimizer"
            className="group relative bg-white p-8 rounded-2xl shadow-sm border border-zinc-200 hover:shadow-md hover:border-indigo-300 transition-all duration-200 flex flex-col items-center text-center overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500 transform origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
            <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-200">
              <Scissors size={32} strokeWidth={1.5} />
            </div>
            <h2 className="text-2xl font-semibold text-zinc-900 mb-3">Cut Optimizer</h2>
            <p className="text-zinc-500 leading-relaxed">
              Optimize panel cutting layouts. Minimize wastage, arrange parts intelligently, and generate cutting plans.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
