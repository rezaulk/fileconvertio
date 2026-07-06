export function LoadingScreen() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
      <div className="text-center space-y-8">
        {/* Logo and spinner */}
        <div className="relative">
          <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <svg
              className="w-10 h-10 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
              />
            </svg>
          </div>
          
          {/* Animated rings */}
          <div className="absolute inset-0 border-4 border-blue-200 rounded-2xl animate-ping"></div>
          <div className="absolute inset-[-8px] border-2 border-blue-100 rounded-3xl animate-pulse"></div>
        </div>

        {/* Loading text */}
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Convertly</h2>
          <p className="text-gray-600">Loading your file converter...</p>
        </div>

        {/* Loading bar */}
        <div className="w-64 h-2 bg-gray-200 rounded-full overflow-hidden mx-auto">
          <div className="w-full h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-pulse"></div>
        </div>

        {/* Feature highlights */}
        <div className="grid grid-cols-3 gap-4 text-center max-w-md mx-auto pt-4">
          <div className="space-y-2">
            <div className="text-2xl">⚡</div>
            <p className="text-xs text-gray-500">Fast</p>
          </div>
          <div className="space-y-2">
            <div className="text-2xl">🔒</div>
            <p className="text-xs text-gray-500">Secure</p>
          </div>
          <div className="space-y-2">
            <div className="text-2xl">🎯</div>
            <p className="text-xs text-gray-500">Accurate</p>
          </div>
        </div>
      </div>
    </div>
  );
}
