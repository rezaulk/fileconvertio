import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export default function Pricing() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <div className="container mx-auto px-6 py-16">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Pricing</h1>
          <p className="text-xl text-gray-600 mb-8">
            This page is coming soon. Please continue prompting to fill in this page content.
          </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}
