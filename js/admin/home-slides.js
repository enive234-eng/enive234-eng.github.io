import { heroSettings } from "../hero-slides.js";
import { escapeHtml as esc } from "../seo-content.js";
import { prepareImage, uploadImage } from "./uploads.js";

export async function editHomeSlides(client, shell, demoMode) {
  shell('<section class="panel" id="home-slides">Loading homepage photos…</section>');
  const panel = document.querySelector("#home-slides");
  const {data, error} = await client.from("site_settings").select("value")
    .eq("key","home_slides").maybeSingle();
  if (error) {
    panel.textContent = error.message;
    return;
  }
  const {slides, seconds, autoplay} = heroSettings(data?.value);
  panel.innerHTML = `<h2>Homepage slideshow</h2>
    <p>The first photo appears when the page opens. Use photos you have permission to publish and keep faces near the center for mobile crops.</p>
    <form>
      <fieldset>
        <div class="slide-options">
          <label><input type="checkbox" name="autoplay" ${autoplay ? "checked" : ""}> Play automatically</label>
          <label>Seconds per photo <input name="seconds" type="number" min="3" max="30" required value="${seconds}"></label>
        </div>
        <div class="slide-list"></div>
        <div class="slide-actions">
          <button type="button" data-add>Add photo</button>
          <button type="button" data-reset>Restore original photos</button>
          <button type="submit" class="primary">Save slideshow</button>
        </div>
        <p role="status"></p>
      </fieldset>
    </form>`;
  const form = panel.querySelector("form");
  const fieldset = form.querySelector("fieldset");
  const list = form.querySelector(".slide-list");
  const status = form.querySelector("[role=status]");
  const add = form.querySelector("[data-add]");
  function draw() {
    list.innerHTML = slides.map(({src,alt},i) => `
      <div class="slide-row">
        ${src ? `<img width="108" height="110" src="${esc(src)}" alt="">` : ""}
        <div>
          <label>Photo ${i+1}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif">
          </label>
          <label>Image description
            <input type="text" required maxlength="200" value="${esc(alt)}" placeholder="Describe what’s in the photo">
          </label>
          <div class="slide-actions">
            <button type="button" data-move="-1" ${i===0?"disabled":""}>Move up</button>
            <button type="button" data-move="1" ${i===slides.length-1?"disabled":""}>Move down</button>
            <button type="button" data-remove ${slides.length===1?"disabled":""}>Remove</button>
          </div>
        </div>
      </div>`).join("");
    add.disabled = slides.length >= 8;
    [...list.children].forEach((row,i) => {
      const slide = slides[i];
      row.querySelector('[type="text"]').oninput = e => { slide.alt = e.target.value; };
      row.querySelector('[type="file"]').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        fieldset.disabled = true;
        status.textContent = "Preparing photo…";
        try {
          const prepared = await prepareImage(file);
          if (prepared.error) throw new Error(prepared.error);
          const src = await new Promise((resolve,reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error("Could not open photo."));
            reader.readAsDataURL(prepared.file);
          });
          Object.assign(slide,{src, file:prepared.file, alt:""});
          draw();
          status.textContent = "Add an image description before saving.";
        } catch (err) {
          status.textContent = err.message;
          e.target.value = "";
        } finally {
          fieldset.disabled = false;
        }
      };
      row.querySelectorAll("[data-move]").forEach(button => {
        button.onclick = () => {
          const target = i + Number(button.dataset.move);
          slides.splice(target,0,...slides.splice(i,1));
          draw();
        };
      });
      row.querySelector("[data-remove]").onclick = () => {
        slides.splice(i,1);
        draw();
      };
    });
  }
  add.onclick = () => {
    slides.push({src:"",alt:""});
    draw();
    list.lastElementChild.querySelector('[type="file"]').click();
  };
  form.querySelector("[data-reset]").onclick = () => {
    slides.splice(0,slides.length,...heroSettings().slides);
    draw();
    status.textContent = "Original photos restored in preview. Save to publish.";
  };
  form.oninput = () => {status.textContent = "Unsaved changes.";};
  form.onsubmit = async event => {
    event.preventDefault();
    if (slides.some(s => !s.src || !s.alt.trim())) {
      status.textContent = "Choose a photo and enter a description for every row.";
      return;
    }
    if (demoMode) {
      status.textContent = "Demo only. Sign in to the admin panel to publish.";
      return;
    }
    fieldset.disabled = true;
    try {
      status.textContent = "Saving slideshow…";
      for (const slide of slides) {
        if (!slide.file) continue;
        const upload = await uploadImage(client,"gallery-images",slide.file,{baseName:"homepage",folder:"slides"});
        if (upload.error) throw upload.error;
        slide.src = "/media/gallery-images/" + upload.path;
        delete slide.file;
      }
      const value = {
        seconds: form.elements.seconds.valueAsNumber,
        autoplay: form.elements.autoplay.checked,
        slides: slides.map(({src,alt}) => ({src,alt:alt.trim()})),
      };
      const result = await client.from("site_settings").upsert({
        key:"home_slides", value, updated_at:new Date().toISOString(),
      });
      if (result.error) throw result.error;
      draw();
      status.textContent = "Slideshow saved. Allow a minute for the homepage to refresh.";
    } catch (err) {
      status.textContent = err.message || "Could not save the slideshow. Please retry.";
    } finally {
      fieldset.disabled = false;
    }
  };
  draw();
}
