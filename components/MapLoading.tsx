export default function MapLoading() {
  return (
    <div className="absolute inset-0 z-0 flex items-center justify-center bg-abyss">
      <div className="relative h-32 w-32">
        <div className="absolute inset-0 animate-ping rounded-full border-2 border-sonar/60" />
        <div
          className="absolute inset-4 animate-ping rounded-full border-2 border-sonar/40"
          style={{ animationDelay: "0.4s" }}
        />
        <div className="absolute inset-8 flex items-center justify-center rounded-full bg-deep">
          <span className="font-hud text-sm tracking-[0.2em] text-sonar">CONE-AR</span>
        </div>
      </div>
    </div>
  );
}
