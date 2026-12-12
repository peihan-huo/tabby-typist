// Tabby Typist for the desktop: the cat sits in a corner of the screen, on top
// of every window, and types and mouses along with you.
//
// A borderless, transparent, click-through window shows pet.html (with cat.js
// inlined) in a WKWebView. Global event monitors forward each key press, mouse
// move, click and scroll to the cat. Nothing is stored or sent anywhere: a key
// only ever becomes a call to the cat's pressKey().
//
// Build: desktop/build.sh

import ApplicationServices
import Cocoa
import ServiceManagement
import WebKit

private let catAspect: CGFloat = 392.0 / 440.0

private enum CatSize: String, CaseIterable {
  case small, medium, large
  var width: CGFloat {
    switch self {
    case .small: return 180
    case .medium: return 260
    case .large: return 360
    }
  }
  var title: String { rawValue.capitalized }
}

private let coats: [(id: String, title: String)] = [
  ("grey", "Grey tabby"),
  ("orange", "Orange tabby"),
  ("black", "Black cat"),
]

/// Lets the user drag the window while "Move Cat" is on.
private final class DragView: NSView {
  override func mouseDown(with event: NSEvent) {
    window?.performDrag(with: event)
  }

  override func draw(_ dirtyRect: NSRect) {
    let path = NSBezierPath(
      roundedRect: bounds.insetBy(dx: 2, dy: 2), xRadius: 14, yRadius: 14)
    path.lineWidth = 2
    path.setLineDash([6, 4], count: 2, phase: 0)
    NSColor.systemOrange.setStroke()
    path.stroke()
  }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate,
  WKScriptMessageHandler
{
  private var window: NSWindow!
  private var web: WKWebView!
  private var dragView: DragView!
  private var statusItem: NSStatusItem!
  private var monitors: [Any] = []
  private var keyMonitorsInstalled = false
  private var lastMove = Date.distantPast
  private var lastScroll = Date.distantPast
  private var downModifiers: Set<UInt16> = []
  private var trustTimer: Timer?
  private let defaults = UserDefaults.standard

  private var coat: String {
    get { defaults.string(forKey: "coat") ?? "grey" }
    set { defaults.set(newValue, forKey: "coat") }
  }
  private var size: CatSize {
    get { CatSize(rawValue: defaults.string(forKey: "size") ?? "") ?? .medium }
    set { defaults.set(newValue.rawValue, forKey: "size") }
  }
  private var mirrored: Bool {
    get { defaults.object(forKey: "mirrored") as? Bool ?? false }
    set { defaults.set(newValue, forKey: "mirrored") }
  }
  private var showKeys: Bool {
    get { defaults.object(forKey: "showKeys") as? Bool ?? true }
    set { defaults.set(newValue, forKey: "showKeys") }
  }
  private var moving = false

  func applicationDidFinishLaunching(_ notification: Notification) {
    makeWindow()
    makeStatusItem()
    installMouseMonitors()
    requestTypingPermission(prompt: true)
  }

  // MARK: - Window

  private func makeWindow() {
    let w = size.width
    let frame = NSRect(x: 0, y: 0, width: w, height: w * catAspect)
    window = NSWindow(
      contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
    window.isOpaque = false
    window.backgroundColor = .clear
    window.hasShadow = false
    window.level = .floating
    window.ignoresMouseEvents = true
    window.collectionBehavior = [
      .canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle,
    ]

    let config = WKWebViewConfiguration()
    config.userContentController.add(self, name: "log")
    web = WKWebView(frame: frame, configuration: config)
    web.setValue(false, forKey: "drawsBackground")
    web.navigationDelegate = self
    web.autoresizingMask = [.width, .height]

    let content = NSView(frame: frame)
    content.addSubview(web)
    dragView = DragView(frame: frame)
    dragView.autoresizingMask = [.width, .height]
    dragView.isHidden = true
    content.addSubview(dragView)
    window.contentView = content

    if !window.setFrameUsingName("TabbyTypistCat") {
      placeInCorner()
    }
    window.setFrameAutosaveName("TabbyTypistCat")
    window.orderFrontRegardless()
    loadPage()
  }

  private func placeInCorner() {
    guard let screen = NSScreen.main else { return }
    let v = screen.visibleFrame
    let s = window.frame.size
    window.setFrameOrigin(NSPoint(x: v.maxX - s.width - 24, y: v.minY + 12))
  }

  private func loadPage() {
    guard
      let pageURL = Bundle.main.url(forResource: "pet", withExtension: "html"),
      let catURL = Bundle.main.url(forResource: "cat", withExtension: "js"),
      let page = try? String(contentsOf: pageURL, encoding: .utf8),
      let cat = try? String(contentsOf: catURL, encoding: .utf8)
    else {
      NSLog("Tabby Typist: pet.html or cat.js is missing from the app bundle")
      return
    }
    let script = cat.replacingOccurrences(of: "\nexport ", with: "\n")
    web.loadHTMLString(page.replacingOccurrences(of: "/*CAT_JS*/", with: script), baseURL: nil)
  }

  nonisolated func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    let body = MainActor.assumeIsolated { "\(message.body)" }
    NSLog("Tabby Typist page: \(body)")
  }

  nonisolated func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    Task { @MainActor in
      self.call("tabby.coat(\(self.js(self.coat)), false)")
      self.call("tabby.mirrored(\(self.mirrored))")
      self.call("tabby.showKeys(\(self.showKeys))")
      let started = try? await self.web.evaluateJavaScript("typeof window.tabby")
      if (started as? String) != "object" { NSLog("Tabby Typist: the cat page did not start") }
    }
  }

  private func resize(to newSize: CatSize) {
    size = newSize
    let old = window.frame
    let w = newSize.width
    let h = w * catAspect
    // Keep the bottom-right corner where it is.
    window.setFrame(NSRect(x: old.maxX - w, y: old.minY, width: w, height: h), display: true)
    rebuildMenu()
  }

  // MARK: - Talking to the cat

  private func js(_ s: String) -> String {
    let data = (try? JSONEncoder().encode(s)) ?? Data("\"\"".utf8)
    return String(decoding: data, as: UTF8.self)
  }

  private func call(_ script: String) {
    web.evaluateJavaScript("window.tabby && \(script)", completionHandler: nil)
  }

  /// Where the pointer is, as fractions of the screen it is on (0,0 top-left).
  private func pointer() -> (Double, Double) {
    let p = NSEvent.mouseLocation
    let screen = NSScreen.screens.first { NSMouseInRect(p, $0.frame, false) } ?? NSScreen.main
    guard let f = screen?.frame, f.width > 0, f.height > 0 else { return (0.5, 0.5) }
    return (Double((p.x - f.minX) / f.width), Double(1 - (p.y - f.minY) / f.height))
  }

  /// Where the pointer is relative to the cat window ((0,0) top-left, (1,1) bottom-right).
  private func windowPointer() -> (Double, Double)? {
    guard !moving, let window else { return nil }
    let p = NSEvent.mouseLocation
    let f = window.frame
    guard f.width > 0, f.height > 0 else { return nil }
    return (Double((p.x - f.minX) / f.width), Double(1 - (p.y - f.minY) / f.height))
  }

  private func mouse(click: String?) {
    let (x, y) = pointer()
    let c = click.map { js($0) } ?? "null"
    if let (wx, wy) = windowPointer() {
      call("tabby.mouse(\(x), \(y), \(c), \(wx), \(wy))")
    } else {
      call("tabby.mouse(\(x), \(y), \(c))")
    }
  }

  private func token(for e: NSEvent) -> String? {
    switch e.keyCode {
    case 36, 76: return "Return"
    case 48: return "Tab"
    case 51, 117: return "Backspace"
    case 53: return "Escape"
    case 49: return " "
    case 123: return "left"
    case 124: return "right"
    case 125, 126: return "up"
    default:
      guard let ch = e.charactersIgnoringModifiers?.first, !ch.isNewline else { return nil }
      return String(ch)
    }
  }

  // MARK: - Global input

  private func installMouseMonitors() {
    let mask: NSEvent.EventTypeMask = [
      .mouseMoved, .leftMouseDragged, .rightMouseDragged,
      .leftMouseDown, .rightMouseDown, .scrollWheel,
    ]
    if let m = NSEvent.addGlobalMonitorForEvents(matching: mask, handler: { [weak self] e in
      MainActor.assumeIsolated { self?.handleMouse(e) }
    }) {
      monitors.append(m)
    }
  }

  private func handleMouse(_ e: NSEvent) {
    let now = Date()
    switch e.type {
    case .leftMouseDown: mouse(click: "left")
    case .rightMouseDown: mouse(click: "right")
    case .scrollWheel:
      guard now.timeIntervalSince(lastScroll) > 0.25 else { return }
      lastScroll = now
      mouse(click: "scroll")
    default:
      guard now.timeIntervalSince(lastMove) > 0.028 else { return }
      lastMove = now
      mouse(click: nil)
    }
  }

  /// Key presses from other apps need Accessibility access. Until it is
  /// granted the cat still follows the mouse.
  private func requestTypingPermission(prompt: Bool) {
    let opts = ["AXTrustedCheckOptionPrompt": prompt] as CFDictionary
    if AXIsProcessTrustedWithOptions(opts) {
      installKeyMonitors()
      return
    }
    trustTimer?.invalidate()
    trustTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self, AXIsProcessTrusted() else { return }
        self.trustTimer?.invalidate()
        self.installKeyMonitors()
        self.rebuildMenu()
      }
    }
  }

  private func installKeyMonitors() {
    guard !keyMonitorsInstalled else { return }
    keyMonitorsInstalled = true
    if let m = NSEvent.addGlobalMonitorForEvents(matching: [.keyDown, .flagsChanged], handler: {
      [weak self] e in
      MainActor.assumeIsolated { self?.handleKey(e) }
    }) {
      monitors.append(m)
    }
  }

  private func modifierToken(for e: NSEvent) -> (token: String, down: Bool)? {
    switch e.keyCode {
    case 54: return ("rcmd", e.modifierFlags.contains(.command))
    case 55: return ("cmd", e.modifierFlags.contains(.command))
    case 56: return ("shift", e.modifierFlags.contains(.shift))
    case 60: return ("rshift", e.modifierFlags.contains(.shift))
    case 57: return ("caps", true)
    case 58: return ("alt", e.modifierFlags.contains(.option))
    case 61: return ("ralt", e.modifierFlags.contains(.option))
    case 59: return ("ctrl", e.modifierFlags.contains(.control))
    case 62: return ("rctrl", e.modifierFlags.contains(.control))
    default: return nil
    }
  }

  private func handleKey(_ e: NSEvent) {
    if e.type == .flagsChanged {
      guard let mod = modifierToken(for: e) else { return }
      if e.keyCode == 57 {
        call("tabby.key(\(js(mod.token)))")
      } else if mod.down {
        if downModifiers.insert(e.keyCode).inserted {
          call("tabby.key(\(js(mod.token)))")
        }
      } else {
        downModifiers.remove(e.keyCode)
      }
      return
    }
    guard !e.isARepeat, let t = token(for: e) else { return }
    call("tabby.key(\(js(t)))")
  }

  // MARK: - Menu bar

  private func makeStatusItem() {
    statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    if let button = statusItem.button {
      button.image = NSImage(systemSymbolName: "cat.fill", accessibilityDescription: "Tabby Typist")
      if button.image == nil { button.title = "🐱" }
    }
    rebuildMenu()
  }

  private func item(_ title: String, _ action: Selector, on: Bool = false, tag: Int = 0)
    -> NSMenuItem
  {
    let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
    i.target = self
    i.state = on ? .on : .off
    i.tag = tag
    return i
  }

  private func rebuildMenu() {
    let menu = NSMenu()
    let header = NSMenuItem(title: "Tabby Typist", action: nil, keyEquivalent: "")
    header.isEnabled = false
    menu.addItem(header)
    menu.addItem(.separator())

    for (i, c) in coats.enumerated() {
      menu.addItem(item(c.title, #selector(pickCoat(_:)), on: coat == c.id, tag: i))
    }
    menu.addItem(.separator())

    let sizes = NSMenu()
    for (i, s) in CatSize.allCases.enumerated() {
      sizes.addItem(item(s.title, #selector(pickSize(_:)), on: size == s, tag: i))
    }
    let sizeItem = NSMenuItem(title: "Size", action: nil, keyEquivalent: "")
    sizeItem.submenu = sizes
    menu.addItem(sizeItem)

    let orientations = NSMenu()
    orientations.addItem(item("Standard", #selector(pickOrientation(_:)), on: !mirrored, tag: 0))
    orientations.addItem(
      item("Mirror My Hands", #selector(pickOrientation(_:)), on: mirrored, tag: 1))
    let orientationItem = NSMenuItem(title: "Orientation", action: nil, keyEquivalent: "")
    orientationItem.submenu = orientations
    menu.addItem(orientationItem)

    menu.addItem(item(moving ? "Done Moving" : "Move Cat", #selector(toggleMove)))
    menu.addItem(item("Show Typed Letters", #selector(toggleShowKeys), on: showKeys))
    menu.addItem(item("Open at Login", #selector(toggleLogin), on: loginEnabled))
    menu.addItem(.separator())

    if !AXIsProcessTrusted() {
      menu.addItem(item("Let the Cat See Your Typing…", #selector(openAccessibility)))
      menu.addItem(.separator())
    }
    let quit = NSMenuItem(title: "Quit Tabby Typist", action: #selector(NSApp.terminate(_:)), keyEquivalent: "q")
    menu.addItem(quit)
    statusItem.menu = menu
  }

  @objc private func pickCoat(_ sender: NSMenuItem) {
    coat = coats[sender.tag].id
    call("tabby.coat(\(js(coat)))")
    rebuildMenu()
  }

  @objc private func pickSize(_ sender: NSMenuItem) {
    resize(to: CatSize.allCases[sender.tag])
  }

  @objc private func pickOrientation(_ sender: NSMenuItem) {
    mirrored = (sender.tag == 1)
    call("tabby.mirrored(\(mirrored))")
    rebuildMenu()
  }

  @objc private func toggleMove() {
    moving.toggle()
    window.ignoresMouseEvents = !moving
    dragView.isHidden = !moving
    dragView.needsDisplay = true
    rebuildMenu()
  }

  @objc private func toggleShowKeys() {
    showKeys.toggle()
    call("tabby.showKeys(\(showKeys))")
    rebuildMenu()
  }

  private var loginEnabled: Bool { SMAppService.mainApp.status == .enabled }

  @objc private func toggleLogin() {
    do {
      if loginEnabled {
        try SMAppService.mainApp.unregister()
      } else {
        try SMAppService.mainApp.register()
      }
    } catch {
      NSLog("Tabby Typist: open at login: \(error)")
    }
    rebuildMenu()
  }

  @objc private func openAccessibility() {
    requestTypingPermission(prompt: true)
    if let url = URL(
      string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
    {
      NSWorkspace.shared.open(url)
    }
  }
}

MainActor.assumeIsolated {
  let app = NSApplication.shared
  let delegate = AppDelegate()
  app.delegate = delegate
  app.setActivationPolicy(.accessory)
  app.run()
}
