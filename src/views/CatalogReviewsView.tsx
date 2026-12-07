import { adminCatalogApi, adminReviewsApi } from "../api/client";
import {
  PageTitle,
  ResourcePanel,
  date,
  money,
} from "../components/ResourcePanel";
import { useAdmin } from "../context/AdminContext";
export function CatalogReviewsView() {
  const { hasPermission, globalSearch } = useAdmin();
  return (
    <div className="space-y-6">
      <PageTitle
        title="Products & Reviews"
        description="Published catalog and reviews available to your staff permissions."
      />
      {hasPermission("catalog.read", "catalog.manage") && (
        <ResourcePanel
          key={globalSearch}
          title="Products"
          load={() => adminCatalogApi.listProducts(globalSearch)}
          name={(r) => `${r.name} at ${r.store_name}`}
          columns={[
            { label: "Product", render: (r) => r.name },
            { label: "Store", render: (r) => r.store_name },
            { label: "Category", render: (r) => r.category },
            { label: "Price", render: (r) => money(r.asking_price_minor) },
            { label: "State", render: (r) => r.state },
          ]}
          actions={(r) =>
            hasPermission("catalog.manage")
              ? [
                  {
                    label: r.state === "archived" ? "Restore" : "Archive",
                    run: (_row, reason) =>
                      r.state === "archived"
                        ? adminCatalogApi.restoreProduct(r.id, reason)
                        : adminCatalogApi.archiveProduct(r.id, reason),
                  },
                ]
              : []
          }
        />
      )}
      {hasPermission("reviews.triage", "reviews.moderate") && (
        <ResourcePanel
          title="Reviews"
          load={adminReviewsApi.list}
          name={(r) => `${r.store_name} review`}
          columns={[
            { label: "Store", render: (r) => r.store_name },
            { label: "Rating", render: (r) => r.rating },
            { label: "Review", render: (r) => r.body },
            { label: "Created", render: (r) => date(r.created_at) },
          ]}
        />
      )}
    </div>
  );
}
