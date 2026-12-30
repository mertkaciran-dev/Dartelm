/** @type {import("next").NextConfig} */
export default {
  async redirects() {
    return [
  {
    "source": "/fikirler/yeni",
    "destination": "/ideas/new",
    "permanent": true
  },
  {
    "source": "/fikirler/:path*",
    "destination": "/ideas/:path*",
    "permanent": true
  },
  {
    "source": "/kesfet/yukle",
    "destination": "/discover/upload",
    "permanent": true
  },
  {
    "source": "/kesfet/:path*",
    "destination": "/discover/:path*",
    "permanent": true
  },
  {
    "source": "/pazar/yeni",
    "destination": "/market/new",
    "permanent": true
  },
  {
    "source": "/pazar/istek-listem",
    "destination": "/market/wishlist",
    "permanent": true
  },
  {
    "source": "/pazar/satici",
    "destination": "/market/seller",
    "permanent": true
  },
  {
    "source": "/pazar/:path*",
    "destination": "/market/:path*",
    "permanent": true
  },
  {
    "source": "/projeler/:id/studyo",
    "destination": "/projects/:id/studio",
    "permanent": true
  },
  {
    "source": "/projeler/:path*",
    "destination": "/projects/:path*",
    "permanent": true
  },
  {
    "source": "/topluluklar/yeni",
    "destination": "/communities/new",
    "permanent": true
  },
  {
    "source": "/topluluklar/:path*",
    "destination": "/communities/:path*",
    "permanent": true
  },
  {
    "source": "/topluluk/:path*",
    "destination": "/community/:path*",
    "permanent": true
  },
  {
    "source": "/u/:username/takipciler",
    "destination": "/u/:username/followers",
    "permanent": true
  },
  {
    "source": "/u/:username/takip-edilenler",
    "destination": "/u/:username/following",
    "permanent": true
  },
  {
    "source": "/yonetim/raporlar",
    "destination": "/admin/reports",
    "permanent": true
  },
  {
    "source": "/yonetim/:path*",
    "destination": "/admin/:path*",
    "permanent": true
  },
  {
    "source": "/ara",
    "destination": "/search",
    "permanent": true
  },
  {
    "source": "/ayarlar",
    "destination": "/settings",
    "permanent": true
  },
  {
    "source": "/ekip-bul",
    "destination": "/find-team",
    "permanent": true
  },
  {
    "source": "/gizlilik",
    "destination": "/privacy",
    "permanent": true
  },
  {
    "source": "/iletisim",
    "destination": "/contact",
    "permanent": true
  },
  {
    "source": "/kayit",
    "destination": "/signup",
    "permanent": true
  },
  {
    "source": "/liderlik",
    "destination": "/creators",
    "permanent": true
  },
  {
    "source": "/mesajlar/:path*",
    "destination": "/messages/:path*",
    "permanent": true
  },
  {
    "source": "/panel",
    "destination": "/dashboard",
    "permanent": true
  },
  {
    "source": "/sartlar",
    "destination": "/terms",
    "permanent": true
  },
  {
    "source": "/sifre-yenile",
    "destination": "/reset-password",
    "permanent": true
  },
  {
    "source": "/sifremi-unuttum",
    "destination": "/forgot-password",
    "permanent": true
  },
  {
    "source": "/siparisler",
    "destination": "/orders",
    "permanent": true
  },
  {
    "source": "/takip",
    "destination": "/following",
    "permanent": true
  }
]
  }
}
