"""
CivicEye AI — Resolution Verification Module

Compares before and after repair images using:
1. Structural Similarity Index (SSIM) via scikit-image — when available
2. Pixel-level mean absolute difference — always available as fallback

IMPORTANT: Never automatically declares a repair successful.
If SSIM score or pixel diff is inconclusive, verdict is 'inconclusive'.
Human admin review required for final approval.
"""

import numpy as np
from PIL import Image  # noqa: F401


def _resize_to_match(img1, img2, size=(256, 256)):
    return img1.resize(size), img2.resize(size)


def compare_before_after(before_pil, after_pil):
    """
    Compare before and after images.

    Returns:
    {
        improvement_score: 0-100,  # higher = more changed/improved
        confidence: 'low'|'medium'|'high',
        verdict: 'improved'|'unchanged'|'inconclusive',
        explanation: str,
        method: str,
        caveat: str  # always present — warns that human review is needed
    }
    """
    before_resized, after_resized = _resize_to_match(before_pil, after_pil)
    before_arr = np.array(before_resized.convert("L"), dtype=np.float32)
    after_arr = np.array(after_resized.convert("L"), dtype=np.float32)

    method = "pixel-diff"
    ssim_score = None

    # Try SSIM (more reliable)
    try:
        from skimage.metrics import structural_similarity as ssim

        score, _ = ssim(before_arr, after_arr, data_range=255.0, full=True)
        ssim_score = float(score)
        method = "ssim"
    except ImportError:
        pass
    except Exception:
        pass

    # Pixel difference (always computed)
    pixel_diff = float(np.mean(np.abs(before_arr - after_arr)))
    pixel_diff_normalized = min(100.0, pixel_diff / 2.55 * 2.0)

    if method == "ssim" and ssim_score is not None:
        dissimilarity = max(0.0, min(1.0, 1.0 - ssim_score))
        improvement_score = round(dissimilarity * 100)
        confidence = (
            "high"
            if improvement_score > 20
            else "medium" if improvement_score > 10 else "low"
        )

        if improvement_score >= 30:
            verdict = "improved"
            explanation = (
                f"Structural similarity analysis shows significant visual change "
                f"(SSIM: {ssim_score:.2f}). Suggests repair activity occurred."
            )
        elif improvement_score >= 10:
            verdict = "inconclusive"
            explanation = (
                f"Moderate visual difference detected (SSIM: {ssim_score:.2f}). "
                f"Cannot confirm repair completion."
            )
        else:
            verdict = "unchanged"
            explanation = (
                f"Images appear structurally similar (SSIM: {ssim_score:.2f}). "
                f"Issue may still be present."
            )
    else:
        improvement_score = round(pixel_diff_normalized)
        confidence = "low"

        if improvement_score >= 25:
            verdict = "inconclusive"
            explanation = (
                f"Pixel-level difference detected ({improvement_score:.0f}/100). "
                f"Structural analysis unavailable."
            )
        else:
            verdict = "inconclusive"
            explanation = (
                "Minimal visual difference detected via pixel comparison. "
                "Structural analysis unavailable."
            )

    return {
        "improvement_score": improvement_score,
        "confidence": confidence,
        "verdict": verdict,
        "explanation": explanation,
        "method": method,
        "caveat": "⚠️ Automated image comparison is advisory only. Admin review and manual verification required before marking issue as resolved.",
        "ssim_score": ssim_score,
        "pixel_difference": round(pixel_diff, 2),
    }
