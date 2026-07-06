import { FileConverter } from "@/components/FileConverter";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";

export default function Index() {
  return (
    <>
    <div className="min-h-screen bg-white container">
      <Header />

      {/* Hero Section */}
      <section className="py-16 px-6">
        <div className="container mx-auto max-w-4xl text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            File <span className="text-blue-500">Converter</span>
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-12">
            Easily change your documents, images, audio, and videos into any
            format you need - fast, secure, and hassle-free.
          </p>

          {/* File Converter Interface */}
          <div className="file-converter">
            <FileConverter></FileConverter>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features">
        <h2>
          Powerful <span>Features</span>
          <br />
          Made Simple
        </h2>
        <p>
          Convert any file type quickly, securely, and without hassle—everything
          you need, all in one place.
        </p>

        {/* <!-- First Row --> */}
        <div className="row res_768">
          <div className="col-lg-4 col-md-6 mb-4">
            <div className="feature-card">
              <i className="fas fa-sync-alt"></i>
              <h3>All-in-One Converter</h3>
              <p>Supports documents, images, audio, and videos.</p>
            </div>
          </div>
          <div className="col-lg-4 col-md-6 mb-4">
            <div className="feature-card">
              <i className="fa-regular fa-clock"></i>
              <h3>Fast & Easy</h3>
              <p>Convert files quickly with an easy-to-use interface.</p>
            </div>
          </div>
          <div className="col-lg-4 col-md-6 mb-4">
            <div className="feature-card">
              <i className="fa-solid fa-shield-halved"></i>
              <h3>Secure</h3>
              <p>Files are encrypted and auto-deleted after conversion.</p>
            </div>
          </div>
        </div>

        {/* <!-- Second Row --> */}
        <div className="row">
          <div className="col-lg-6 col-md-6 mb-4">
            <div className="feature-card">
              <i className="fa-solid fa-compact-disc"></i>
              <h3>No Installation</h3>
              <p>Works on any device, no downloads needed.</p>
            </div>
          </div>
          <div className="col-lg-6 col-md-6 mb-4">
            <div className="feature-card">
              <i className="fa-regular fa-file"></i>
              <h3>Multiple Formats</h3>
              <p>Supports 300+ file formats for all your conversion needs.</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
    <section className="how-it-works">
  <div className="container">
    <h2>How It Works</h2>
    <div className="steps">

      <div className="step">
        <div className="icon-circle">
          <img src="./assets/images/upload.png" alt="icon" />
        </div>
        <div className="text">
          <h3>1. Upload</h3>
          <p>Drag & drop or choose your file.</p>
        </div>
      </div>

      <div className="step">
        <div className="icon-circle">
                    <img src="./assets/images/format.png" alt="icon" />

        </div>
        <div className="text">
          <h3>2. Format</h3>
          <p>Select the output type you need.</p>
        </div>
      </div>

      <div className="step">
        <div className="icon-circle">          
          <img src="./assets/images/convert.png" alt="icon" />


        </div>
        <div className="text">
          <h3>3. Convert</h3>
          <p>Click convert and wait a few seconds.</p>
        </div>
      </div>

      <div className="step">
        <div className="icon-circle">
                    <img src="./assets/images/download.png" alt="icon" />

        </div>
        <div className="text">
          <h3>4. Download</h3>
          <p>Get your new file instantly.</p>
        </div>
      </div>

    </div>
  </div>
</section>

      {/* Most-Used Conversions */}
<section className="most-used-conversions">
  <h2>Most-Used <span>Conversions</span></h2>
  <p>Quick access to the file conversions people use every day—fast, reliable, and ready when you are.</p>

  <div className="row">
    {/* <!-- Card 1 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/jpg.png" alt="icon"/>
            
            <p>JPG</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/png.png" alt="icon"/>
            <p> PNG</p>
          </div>
        </div>
        <a href="/converter/jpg-png"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 2 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/MP4.png" alt="icon"/>
            
            <p>MP4</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/GIF.png" alt="icon"/>
            <p>GIF</p>
          </div>
        </div>
        
        <a href="/converter/mp4-gif"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 3 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/WAV.png" alt="icon"/>
            
            <p>WAV</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/MP3.png" alt="icon"/>
            <p> MP3</p>
          </div>
        </div>
        
        <a href="/converter/wav-mp3"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 4 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/DOC.png" alt="icon"/>
            
            <p>DOC</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/PDF.png" alt="icon"/>
            <p> PDF</p>
          </div>
        </div>
        
        <a href="/converter/doc-pdf"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 5 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/png.png" alt="icon"/>
            
            <p>PNG</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/jpg.png" alt="icon"/>
            <p> JPG</p>
          </div>
        </div>
        
        <a href="/converter/png-jpg"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 6 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/GIF.png" alt="icon"/>
            
            <p>GIF</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/MP4.png" alt="icon"/>
            <p> MP4</p>
          </div>
        </div>
        
        <a href="/converter/gif-mp4"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 7 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/MP4.png" alt="icon"/>
            
            <p>MP4</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/MP3.png" alt="icon"/>
            <p> MP3</p>
          </div>
        </div>
        
        <a href="/converter/mp4-mp3"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>

    {/* <!-- Card 8 --> */}
    <div className="col-lg-3 col-md-6 mb-4">
      <div className="conversion-card">
        <div className="file-types">
          <div className="file">
            <img src="./assets/images/PDF.png" alt="icon"/>
            
            <p>PDF</p>
          </div>
          <span className="to">to</span>
          <div className="file">
            <img src="./assets/images/DOC.png" alt="icon"/>
            <p> DOC</p>
          </div>
        </div>
        
        <a href="/converter/pdf-doc"> <button className="convert-btn">Convert Now <i className="fas fa-sync-alt"></i></button></a>
      </div>
    </div>
  </div>

  {/* <!-- View More Button --> */}
  <div className="view-more-container">
    <button className="view-more-btn">View More</button>
  </div>
</section>


      {/* CTA Section */}
     <section className="cta">
  <h2>Start <span>Converting Now</span></h2>
  <p>Upload your file, choose your format, and get the result in seconds—simple, secure, and free.</p>
  <button className="cta-btn">Upload and Convert</button>
  <div className="angle_jpg">
  <img src="./assets/images/angle-JPG.png" alt="icon"/>
  </div>
  <div className="angle_png">
  <img src="./assets/images/angle-PNG.png" alt="icon"/>
  </div>
</section>

    </div>
      <Footer />
    </>

  );
}
