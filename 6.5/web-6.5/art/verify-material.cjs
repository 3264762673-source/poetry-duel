/* Run with PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE when using a shared local install. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  });
  try {
    const page = await browser.newPage({ viewport: { width:800, height:450 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.setContent('<section class="page show"><canvas data-yue-moonlight style="width:800px;height:450px"></canvas></section>');
    await page.evaluate(() => {
      const draw = WebGLRenderingContext.prototype.drawArrays;
      WebGLRenderingContext.prototype.drawArrays = function(...args) {
        draw.apply(this,args);
        if (!window.textureSample) {
          const p = new Uint8Array(4);
          this.readPixels(Math.floor(this.drawingBufferWidth*.76), Math.floor(this.drawingBufferHeight*.89),
            1, 1, this.RGBA, this.UNSIGNED_BYTE, p);
          window.textureSample = Array.from(p);
        }
      };
    });
    await page.addScriptTag({path:path.join(__dirname,"moonlight.js")});
    const waitState = state => page.waitForFunction(s =>
      document.querySelector("canvas").dataset.materialState === s, state);
    await waitState("animated");
    await page.waitForFunction(() => !!window.textureSample);
    const sample = await page.evaluate(() => window.textureSample);
    assert(sample[0] > 0 && sample[3] > 0);
    await page.emulateMedia({reducedMotion:"reduce"});
    await waitState("static");
    await page.locator("section").evaluate(el=>el.classList.remove("show"));
    await waitState("paused");
    await page.locator("section").evaluate(el=>el.classList.add("show"));
    await page.emulateMedia({reducedMotion:"no-preference"});
    await waitState("animated");
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.getContext = () => null;
      document.body.append(c);
      YueMoonlight.mount(c);
      window.noGLState = c.dataset.materialState;
    });
    assert.equal(await page.evaluate(()=>window.noGLState),"static");
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({sample, animated:true, reducedMotion:true, paused:true, resumed:true, noWebGL:true, errors}));
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e.message);process.exitCode=1});
