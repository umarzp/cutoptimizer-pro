import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function KitchenModules() {
  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-3xl w-full text-center">
        <h1 className="text-4xl font-bold text-zinc-900 mb-4 tracking-tight">
          Kitchen Modules
        </h1>
        <p className="text-lg text-zinc-600 mb-8">
          This module is under construction. Content will be added here soon.
        </p>
        <Link 
          to="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-zinc-900 text-white rounded-xl font-medium hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft size={20} />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
