(function () {
  "use strict";

  if (window.__renderyFastPasteInjected === true) {
    return;
  }
  window.__renderyFastPasteInjected = true;

  function isTextEditableTarget(target) {
    if (!target) {
      return false;
    }

    var tagName = target.tagName ? target.tagName.toUpperCase() : "";
    if (tagName === "INPUT" || tagName === "TEXTAREA") {
      return true;
    }

    var node = target;
    while (node && node.nodeType === 1) {
      if (node.isContentEditable === true) {
        return true;
      }
      node = node.parentElement;
    }

    return false;
  }

  function extractImageFileFromClipboard(clipboardData) {
    if (!clipboardData) {
      return null;
    }

    if (clipboardData.files && clipboardData.files.length > 0) {
      for (var i = 0; i < clipboardData.files.length; i++) {
        var fileCandidate = clipboardData.files[i];
        if (
          fileCandidate &&
          typeof fileCandidate.type === "string" &&
          fileCandidate.type.indexOf("image/") === 0
        ) {
          return fileCandidate;
        }
      }
    }

    if (clipboardData.items && clipboardData.items.length > 0) {
      for (var j = 0; j < clipboardData.items.length; j++) {
        var item = clipboardData.items[j];
        if (
          item &&
          item.kind === "file" &&
          typeof item.type === "string" &&
          item.type.indexOf("image/") === 0
        ) {
          var itemFile = item.getAsFile();
          if (itemFile) {
            return itemFile;
          }
        }
      }
    }

    return null;
  }

  function findVisibleFileInput() {
    var candidates = document.querySelectorAll('input[type="file"]');
    for (var i = 0; i < candidates.length; i++) {
      var candidate = candidates[i];
      var rect = candidate.getBoundingClientRect();
      var style = window.getComputedStyle(candidate);
      var isHidden =
        style.display === "none" ||
        style.visibility === "hidden" ||
        (rect.width === 0 && rect.height === 0 && style.position !== "fixed");

      if (!isHidden) {
        return candidate;
      }
    }

    if (candidates.length > 0) {
      return candidates[0];
    }

    return null;
  }

  function createHiddenFileInput() {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.position = "fixed";
    input.style.top = "-9999px";
    input.style.left = "-9999px";
    input.style.width = "1px";
    input.style.height = "1px";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    input.setAttribute("aria-hidden", "true");
    input.setAttribute("tabindex", "-1");
    input.setAttribute("data-rendery-fast-paste", "true");

    var targetParent = document.body || document.documentElement;
    targetParent.appendChild(input);

    return input;
  }

  function resolveFileInput() {
    var existingInput = findVisibleFileInput();
    if (existingInput) {
      return existingInput;
    }

    return createHiddenFileInput();
  }

  function assignFileToInput(input, file) {
    var dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    input.files = dataTransfer.files;

    var changeEvent = new Event("change", {
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(changeEvent);

    var inputEvent = new Event("input", {
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(inputEvent);
  }

  function handlePaste(event) {
    try {
      if (isTextEditableTarget(event.target)) {
        return;
      }

      var clipboardData = event.clipboardData || window.clipboardData;
      if (!clipboardData) {
        return;
      }

      var imageFile = extractImageFileFromClipboard(clipboardData);
      if (!imageFile) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      var targetInput = resolveFileInput();
      assignFileToInput(targetInput, imageFile);
    } catch (error) {
      console.error(
        "[Rendery Fast Paste] クリップボード画像のペースト処理中にエラーが発生しました:",
        error
      );
    }
  }

  document.addEventListener("paste", handlePaste, true);
})();
