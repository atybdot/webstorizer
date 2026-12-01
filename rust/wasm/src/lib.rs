//! Minimal C ABI around `vector-core` for the browser.
//!
//! The JS side allocates a buffer, copies the encoded image and the JSON
//! config into wasm memory, calls `vectorize`, then reads the JSON result
//! from `out_ptr`/`out_len`. One call at a time, on one worker thread.

use std::alloc::{alloc as rust_alloc, dealloc as rust_dealloc, Layout};
use std::slice;
use std::sync::Mutex;

use vector_core::config::VectorizeConfig;
use vector_core::vectorize_bytes;

/// Result slot. A single worker serialises calls, so a lock is enough and
/// keeps the pointer stable while JS copies it out.
static RESULT: Mutex<Vec<u8>> = Mutex::new(Vec::new());

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
	if len == 0 {
		return std::ptr::null_mut();
	}
	let layout = Layout::from_size_align(len, 8).expect("valid layout");
	unsafe { rust_alloc(layout) }
}

/// # Safety
/// `ptr` and `len` must come from a previous `alloc` call.
#[no_mangle]
pub unsafe extern "C" fn free(ptr: *mut u8, len: usize) {
	if ptr.is_null() || len == 0 {
		return;
	}
	let layout = Layout::from_size_align_unchecked(len, 8);
	rust_dealloc(ptr, layout);
}

/// Vectorize an encoded image. Returns 1 on success, 0 on failure.
///
/// The payload is a JSON object: `{ "config": {...}, "width"?: number }`.
/// Errors are written to the result slot as `{ "error": "..." }`.
///
/// # Safety
/// Both pointers must describe valid wasm memory regions.
#[no_mangle]
pub unsafe extern "C" fn vectorize(
	image_ptr: *const u8,
	image_len: usize,
	config_ptr: *const u8,
	config_len: usize,
) -> u32 {
	let image = slice::from_raw_parts(image_ptr, image_len);
	let config_bytes = slice::from_raw_parts(config_ptr, config_len);

	let config: VectorizeConfig = match serde_json::from_slice(config_bytes) {
		Ok(config) => config,
		Err(error) => {
			store_error(&format!("invalid config: {error}"));
			return 0;
		}
	};

	match vectorize_bytes(image, &config) {
		Ok(result) => match serde_json::to_vec(&result) {
			Ok(json) => {
				store(&json);
				1
			}
			Err(error) => {
				store_error(&format!("serialize failed: {error}"));
				0
			}
		},
		Err(error) => {
			store_error(&error.to_string());
			0
		}
	}
}

#[no_mangle]
pub extern "C" fn out_ptr() -> *const u8 {
	RESULT.lock().map(|buf| buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn out_len() -> usize {
	RESULT.lock().map(|buf| buf.len()).unwrap_or(0)
}

/// Engine version, useful for cache busting in the UI.
#[no_mangle]
pub extern "C" fn version() -> u32 {
	1
}

fn store(bytes: &[u8]) {
	if let Ok(mut buf) = RESULT.lock() {
		buf.clear();
		buf.extend_from_slice(bytes);
	}
}

fn store_error(message: &str) {
	let payload = serde_json::json!({ "error": message });
	store(payload.to_string().as_bytes());
}
