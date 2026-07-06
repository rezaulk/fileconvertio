export function Footer() {
  return (
    // <footer className="bg-gray-900 text-white">
    //   <div className="container mx-auto px-6 py-12">
    //     <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
    //       <div>
    //         <div className="flex items-center space-x-2 mb-4">
    //           <div className="w-8 h-8 bg-convertly-blue rounded-lg flex items-center justify-center">
    //             <svg
    //               className="w-5 h-5 text-white"
    //               fill="none"
    //               stroke="currentColor"
    //               viewBox="0 0 24 24"
    //             >
    //               <path
    //                 strokeLinecap="round"
    //                 strokeLinejoin="round"
    //                 strokeWidth={2}
    //                 d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
    //               />
    //             </svg>
    //           </div>
    //           <span className="text-xl font-bold">Convertly</span>
    //         </div>
    //         <p className="text-gray-400 text-sm">
    //           Fast, secure, and easy file conversion - anywhere, anytime.
    //         </p>
    //       </div>

    //       <div>
    //         <h3 className="font-semibold mb-4">Quick Links</h3>
    //         <ul className="space-y-2 text-sm text-gray-400">
    //           <li><a href="/about" className="hover:text-white transition-colors">About</a></li>
    //           <li><a href="/how-it-works" className="hover:text-white transition-colors">How It Works</a></li>
    //           <li><a href="/popular-conversions" className="hover:text-white transition-colors">Popular Conversions</a></li>
    //           <li><a href="/contact" className="hover:text-white transition-colors">Contact Us</a></li>
    //         </ul>
    //       </div>

    //       <div>
    //         <h3 className="font-semibold mb-4">Supported Formats</h3>
    //         <ul className="space-y-2 text-sm text-gray-400">
    //           <li>PDF</li>
    //           <li>DOCX</li>
    //           <li>JPG</li>
    //           <li>PNG</li>
    //           <li>More</li>
    //         </ul>
    //       </div>

    //       <div>
    //         <h3 className="font-semibold mb-4">Newsletter</h3>
    //         <div className="space-y-2">
    //           <Input
    //             type="email"
    //             placeholder="Enter your email address"
    //             className="bg-gray-800 border-gray-700 text-white placeholder-gray-400"
    //           />
    //           <Button className="w-full bg-convertly-blue hover:bg-convertly-blue-dark">
    //             Subscribe Now
    //           </Button>
    //         </div>
    //       </div>
    //     </div>

    //     <div className="border-t border-gray-800 mt-8 pt-8 flex flex-col md:flex-row justify-between items-center">
    //       <p className="text-sm text-gray-400">© 2025 Convertly. All rights reserved.</p>
    //       <div className="flex space-x-6 mt-4 md:mt-0">
    //         <a href="/privacy" className="text-sm text-gray-400 hover:text-white transition-colors">
    //           Privacy Policy
    //         </a>
    //         <a href="/terms" className="text-sm text-gray-400 hover:text-white transition-colors">
    //           Terms of Service
    //         </a>
    //       </div>
    //     </div>
    //   </div>
    // </footer>

 
<footer className="footer">
  <div className="footer-top">
    <div className="footer-left">
      <div className="logo">
        <a href="index.html"><img src="../assets/images/footer-logo.png" alt="logo" /></a>
      </div>
      <p>Fast, secure, and easy file conversion <br className="d-lg-block d-none" /> — anytime, anywhere.</p>
      <div className="social-icons">
        <a href="#"><i className="fa-brands fa-facebook-f"></i></a>
        <a href="#"><i className="fa-brands fa-x-twitter"></i></a>
        <a href="#"><i className="fa-brands fa-youtube"></i></a>
        <a href="#"><i className="fa-brands fa-instagram"></i></a>
      </div>
    </div>

    <div className="footer-links">
      <h4>Quick Links</h4>
      <a href="#">Home</a>
      <a href="#">How It Works</a>

      
      <a href="#">Popular Conversions</a>
      <a href="#">Contact Us</a>
    </div>

    <div className="footer-links">
      <h4>Supported Formats</h4>
      <a href="#">PDF</a>
      <a href="#">DOCX</a>
      <a href="#">XLSX</a>
      <a href="#">More</a>
    </div>

<div className="newsletter">
  <h4>Newsletter</h4>
  <div className="newsletter-input">
    <input type="email " id="newsletter-email" placeholder="Enter your mail address " />
    
      {/* <small id="newsletter-error" className="error-message"></small>   */}
  </div>
  <button className="subscribe-btn">
    <div className="subscribe">Subscribe Now</div>
    <div>    <i className="fa-solid fa-arrow-right"></i>
</div>
  </button>
</div>
    
  </div>

  <div className="footer-bottom">
    <p>© 2025 Convertly. All rights reserved.</p>
    <div className="footer-bottom-links">
      <a href="#">Privacy Policy</a>
      <a href="#">Terms of Service</a>
    </div>
  </div>
</footer>



  );
}
