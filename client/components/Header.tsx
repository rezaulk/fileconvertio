export function Header() {
  return (
     <>
<header>
  {/* <!-- Logo --> */}
  <a href="/">
    <img src="/assets/icon/Black_Version.png" alt="logo" className="h-8 w-auto"  />
  </a>

  {/* <!-- Hamburger Icon --> */}
  <div className="hamburger" id="hamburger">
    <span></span>
    <span></span>
    <span></span>
  </div>

  {/* <!-- Navigation --> */}
  <nav id="nav-menu">
    <div className="dropdown">
      <a href="#">Convert <span className="arrow"></span></a>
      <div className="dropdown-menu">
        <a href="/converter/pdf">PDF to Word</a>
        <a href="/converter/img">Image Converter</a>
        <a href="/converter/video">Video Converter</a>
      </div>
    </div>

    <div className="dropdown">
      <a href="#">Tools <span className="arrow"></span></a>
      <div className="dropdown-menu">
        <a href="#">Merge Files</a>
        <a href="#">Split Files</a>
        <a href="#">Compress Files</a>
      </div>
    </div>

    <div className="dropdown">
      <a href="/api">API <span className="arrow"></span></a>
      <div className="dropdown-menu">
        <a href="#">Documentation</a>
        <a href="#">Pricing</a>
        <a href="#">Get API Key</a>
      </div>
    </div>

    <a href="/pricing">Pricing</a>

    {/* <!-- Auth buttons inside nav for mobile --> */}
    <div className="auth-buttons mobile-auth d-lg-none d-block">
      <a href="#" className="login">Log In</a>
      <a href="#" className="signup">Sign Up</a>
    </div>
  </nav>

  {/* <!-- Auth buttons for desktop --> */}
  <div className="auth-buttons desktop-auth">
    <a href="#" className="login">Log In</a>
    <a href="#" className="signup">Sign Up</a>
  </div>
</header>

</>
    // <header className="border-b border-gray-100 bg-white/80 backdrop-blur-sm">
    //   <div className="container mx-auto px-6 py-4">
    //     <div className="flex items-center justify-between">
    //       <Link to="/" className="flex items-center space-x-2">
    //         <div className="w-8 h-8 bg-convertly-blue rounded-lg flex items-center justify-center">
    //           <svg
    //             className="w-5 h-5 text-white"
    //             fill="none"
    //             stroke="currentColor"
    //             viewBox="0 0 24 24"
    //           >
    //             <path
    //               strokeLinecap="round"
    //               strokeLinejoin="round"
    //               strokeWidth={2}
    //               d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
    //             />
    //           </svg>
    //         </div>
    //         <span className="text-xl font-bold text-gray-900">Convertly</span>
    //       </Link>

    //       <nav className="hidden md:flex items-center space-x-8">
    //         <Link to="/" className="text-gray-700 hover:text-convertly-blue transition-colors">
    //           Convert
    //         </Link>
    //         <Link to="/tools" className="text-gray-700 hover:text-convertly-blue transition-colors">
    //           Tools
    //         </Link>
    //         <Link to="/api" className="text-gray-700 hover:text-convertly-blue transition-colors">
    //           API
    //         </Link>
    //         <Link to="/pricing" className="text-gray-700 hover:text-convertly-blue transition-colors">
    //           Pricing
    //         </Link>
    //       </nav>

    //       <div className="flex items-center space-x-4">
    //         <Button variant="ghost" className="text-gray-700 hover:text-convertly-blue">
    //           Log In
    //         </Button>
    //         <Button className="bg-convertly-blue hover:bg-convertly-blue-dark text-white">
    //           Sign Up
    //         </Button>
    //       </div>
    //     </div>
    //   </div>
    // </header>
  );
}
